const test = require('node:test');
const assert = require('node:assert/strict');
const Space = require('../space.js');
const Studio = require('../studio.js');
const Yard = require('../model.js');

test('Житель у ограды может отойти и развернуться, не пересекая ограду', () => {
  for (const type of [0, 1, 2, Space.goose]) {
    for (const tilt of [0, 15]) {
      for (let yaw = -180; yaw < 180; yaw += 45) {
        const s = Studio.fresh(true);
        const q = Space.fit(s, {
          ...Studio.convert(Yard.item(type)),
          walk: 4,
          sx: 120,
          sy: 165,
          sz: 85,
          pitch: tilt,
          roll: tilt,
          x: 1400,
          z: 1100,
          yaw,
        });
        s.items.push(q);
        const original = Studio.pack(s);
        const motion = Space.walkers(s);
        let far = 0;
        for (let f = 0; f < 450; f++) {
          motion.tick(1 / 30);
          const p = motion.poses[0],
            b = Space.bounds({ ...q, yaw: p.yaw });
          const info = [type, tilt, yaw, f].join('/');
          assert.ok(Math.abs(p.x) + b.x * 100 <= s.width * 50 + 1e-6, 'X ' + info);
          assert.ok(Math.abs(p.z) + b.z * 100 <= s.depth * 50 + 1e-6, 'Z ' + info);
          far = Math.max(far, Math.hypot(p.x - q.x, p.z - q.z));
        }
        assert.ok(far > 10 && far <= 480);
        assert.equal(Studio.pack(s), original);
      }
    }
  }
});

test('Перепад высоты между двумя предметами учитывается при расстановке на склоне', () => {
  const s = Object.assign(Studio.fresh(true), { width: 10, landX: 1, relief: 100 });
  const a = Space.fit(s, { ...Studio.convert(Yard.item(5)), x: 0, z: 0, sy: 100 });
  s.items.push(a);
  const height = Math.round(Space.bounds(a).h * 100);
  const downhill = { ...a, x: -60, lift: height + 4 };
  const uphill = { ...a, x: 60, lift: height - 4 };
  assert.equal(Space.place(s, downhill, -1, true), null, 'Нижняя сторона склона занята');
  assert.deepEqual(Space.place(s, uphill, -1, true), uphill, 'Верхняя сторона свободна');
  s.items.push(uphill);
  assert.deepEqual(Space.arrange(Studio.unpack(Studio.pack(s))), s);
});

test('При подъёме под подарком заяц не задевает его с дальней стороны', () => {
  const s = Object.assign(Studio.fresh(true), {
    width: 10,
    landX: 1,
    relief: 100,
    speed: 100,
    wind: 0,
    gust: 0,
  });
  const actor = (type, x) => ({ ...Studio.convert(Yard.item(type)), x, z: 0, yaw: 90 });
  s.items = [
    { ...actor(1, -160), walk: 4 },
    { ...actor(5, 0), lift: 135 },
  ];
  const motion = Space.walkers(s);
  motion.react('treat', 200, 0);
  // The carrot stays in the scene for twelve seconds.
  for (let frame = 0; frame < 360; frame++) {
    motion.tick(1 / 30);
    const { x, z } = motion.poses[0];
    assert.ok(!Space.conflict({ ...s.items[0], x, z }, s.items[1], s), 'Кадр ' + frame);
  }
  const { x, z } = motion.poses[0];
  assert.ok(Math.hypot(x - 200, z) < 60, 'Заяц добирается до морковки');
});

test('У самой ограды короткая прогулка продолжается даже без места для полного разворота', () => {
  const s = Object.assign(Studio.fresh(true), { speed: 100, wind: 0, gust: 0 });
  const q = Space.fit(s, {
    ...Studio.convert(Yard.item(0)),
    sx: 220,
    sy: 100,
    sz: 35,
    x: 0,
    z: 472,
    walk: 1,
    yaw: 0,
  });
  s.items = [q];
  const motion = Space.walkers(s);
  const trail = new Set();
  for (let frame = 0; frame < 900; frame++) {
    motion.tick(1 / 30);
    const p = motion.poses[0];
    const b = Space.bounds({ ...q, yaw: p.yaw });
    assert.ok(Math.abs(p.z) + b.z * 100 <= s.depth * 50 + 1e-6);
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) <= 120);
    if (frame > 450) trail.add([Math.round(p.x), Math.round(p.z)].join());
  }
  assert.ok(trail.size > 25, 'Продолжает идти после 15 секунд');
});

test('У забора гусь может обойти соседа вдоль ограды', () => {
  const s = Object.assign(Studio.fresh(true), { social: 0 });
  const goose = { ...Studio.convert(Yard.item(Space.goose)), yaw: 0 };
  s.items = [
    { ...goose, x: 630, z: 0, walk: 4 },
    { ...goose, x: 533, z: -20, walk: 0 },
  ];
  const motion = Space.walkers(s);
  let far = 0;
  for (let frame = 0; frame < 900; frame++) {
    motion.tick(1 / 30);
    const { x, z, yaw } = motion.poses[0];
    const q = { ...s.items[0], x, z, yaw };
    assert.ok(!Space.conflict(q, s.items[1], s));
    assert.ok(Math.abs(x) + Space.bounds(q).x * 100 <= s.width * 50 + 1e-6);
    far = Math.max(far, Math.hypot(x - 630, z));
  }
  assert.ok(far > 100);
});
