const test = require('node:test');
const assert = require('node:assert/strict');
const Yard = require('../model.js');
const Space = require('../space.js');
const Studio = require('../studio.js');

function yard(patch = {}, environment = {}) {
  const s = Object.assign(Studio.fresh(true), environment);
  s.items.push(Space.place(s, { ...Studio.convert(Yard.item(3, 500, 540)), ...patch }));
  return s;
}

test('Новый снегирь взлетает, делает круг и возвращается на выбранную высоту', () => {
  for (const lift of [0, 115]) {
    const s = yard({ lift });
    const q = s.items[0], saved = Studio.pack(s);
    assert.equal(q.walk, 3);
    const motion = Space.walkers(s), p = motion.poses[0];
    let high = 0, far = 0, trips = 0, flying = false;
    for (let frame = 0; frame < 750; frame++) {
      const { x, z, lift: y } = p;
      motion.tick(1 / 30);
      assert.ok(Math.hypot(p.x - x, p.z - z, p.lift - y) < 20, 'без скачков');
      far = Math.max(far, Math.hypot(p.x - q.x, p.z - q.z));
      high = Math.max(high, p.lift - lift);
      if (p.lift > lift + 50) flying = true;
      if (flying && p.lift === lift) {
        assert.deepEqual([p.x, p.z], [q.x, q.z]);
        trips++;
        flying = false;
      }
    }
    assert.ok(high > 145 && far > 200 && far <= q.walk * 120);
    assert.ok(trips >= 2);
    assert.equal(Studio.pack(s), saved);
    assert.deepEqual(Studio.unpack(saved), s);
  }
});

test('Пауза, выбор и обновление двора сохраняют позицию в воздухе', () => {
  const s = yard();
  const motion = Space.walkers(s);
  motion.tick(2.4);
  const position = ({ poses: [p] }) => [p.x, p.z, p.lift, p.yaw];
  const before = position(motion);
  assert.ok(before[2] > 30);
  motion.tick(0);
  motion.tick(4, 0);
  assert.deepEqual(position(motion), before);
  const restored = Space.walkers(s, motion.poses);
  assert.deepEqual(position(restored), before);
  restored.tick(0.1);
  assert.notDeepEqual(position(restored), before);
  assert.ok(Math.abs(position(restored)[2] - before[2]) < 40);
});

test('Нулевой радиус сохраняет старую посадку даже при испуге', () => {
  const legacy = Yard.fresh(true);
  legacy.items.push(Yard.item(3, 500, 540));
  assert.equal(Studio.unpack(Yard.pack(legacy)).items[0].walk, 0);
  const s = yard({ walk: 0, lift: 125 });
  const motion = Space.walkers(Studio.unpack(Studio.pack(s)));
  motion.react('scare', 0, 0);
  motion.tick(3);
  const p = motion.poses[0];
  assert.deepEqual([p.x, p.z, p.lift], [0, 0, 125]);
});

test('Стая из 40 снегирей летает над рельефом без столкновений с соседями и ёлками', () => {
  const s = Object.assign(Studio.fresh(true), { speed: 180, landX: 4, landZ: 5, relief: 100 });
  for (let i = 0; i < 60; i++) {
    const type = i < 40 ? 3 : i < 55 ? 0 : 4;
    const item = Studio.convert(Yard.item(type, 500, 540, i < 40 ? 100 : 75));
    s.items.push(Space.place(s, { ...item, yaw: (i * 29) % 360 - 180 }));
  }
  const motion = Space.walkers(s), flying = new Set(), landed = new Set();
  const live = s.items.map(q => ({ ...q }));
  for (let frame = 0; frame < 3600 && landed.size < 40; frame++) {
    motion.tick(1 / 30);
    motion.poses.forEach(({ x, z, lift }, i) => Object.assign(live[i], { x, z, lift }));
    for (let i = 0; i < 40; i++) {
      if (live[i].lift > 60) flying.add(i);
      if (flying.has(i) && !motion.poses[i].flight) landed.add(i);
      for (let j = i + 1; j < live.length; j++)
        if (Space.conflict(live[i], live[j], s)) assert.fail(`Столкновение ${i} и ${j}, кадр ${frame}`);
    }
  }
  assert.equal(landed.size, 40);
});

test('У ограды снегирь разворачивается, не задевая границы, и садится на склоне', () => {
  for (const yaw of [-180, -145, -90, -50, -15, 0, 25, 45, 95, 165])
    for (const walk of [1, 2, 3, 4])
      for (const size of [35, 110, 220])
        for (const x of [0, 1400])
          for (const z of [-1100, 0]) {
            const s = yard(
              { yaw, walk, x, z, sx: size, sy: size, sz: size },
              { width: 10, depth: 8, height: 6, relief: 100, landX: 4, landZ: 5 }
            );
            const q = s.items[0], motion = Space.walkers(s), p = motion.poses[0];
            let high = 0, far = 0;
            for (let frame = 0; frame < 480; frame++) {
              motion.tick(1 / 30);
              const b = Space.bounds({ ...q, yaw: p.yaw });
              assert.ok(Math.abs(p.x) + 100 * b.x <= 500 + 1e-6 && Math.abs(p.z) + 100 * b.z <= 400 + 1e-6);
              assert.ok(p.lift >= 0 && p.lift / 100 + Space.ground(s, p.x / 100, p.z / 100) + b.h <= 6.0001);
              high = Math.max(high, p.lift);
              far = Math.max(far, Math.hypot(p.x - q.x, p.z - q.z));
              if (high > 50 && !p.flight) break;
            }
            assert.ok(high > 50 && far > 15 && far <= 120 * walk + 1e-6);
            assert.deepEqual([p.x, p.z, p.lift], [q.x, q.z, 0], [yaw, walk, size, x, z].join('/'));
          }
});
