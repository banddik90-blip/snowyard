const { test } = require('node:test');
const assert = require('node:assert/strict');
const space = require('../space.js');

const template = space.fresh().items[4];
function item(type, x, z, walk = 4, yaw = 0, size = 75) {
  return { ...template, type, x, z, walk, yaw, sx: size, sy: size, sz: size };
}
const scene = (items) => ({ ...space.fresh(true), items, speed: 100 });
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function check(s, poses) {
  poses.forEach((p, i) => {
    const q = s.items[i];
    assert.ok(distance(p, q) <= q.walk * 120, 'домашний радиус');
    assert.ok(p.express >= 0 && p.express <= 1);
    for (let j = 0; j < i; j++) {
      const o = s.items[j];
      if (distance(p, poses[j]) < (space.radius(q) + space.radius(o)) * 100)
        assert.fail(`пересечение ${i} и ${j}`);
    }
  });
}

test('Приманка за ёлкой. Заяц огибает ствол по дуге, подходит и уходит через 12 секунд', () => {
  const s = scene([item(1, 0, -170), item(4, 0, 0, 0)]);
  const motion = space.walkers(s),
    p = motion.poses[0],
    saved = space.pack(s);
  motion.react('treat', 0, 175);
  let lateral = 0,
    turning = 0;
  for (let i = 0; i < 359; i++) {
    const before = { ...p };
    motion.tick(1 / 30);
    assert.equal(p.mood, 'treat');
    const angle = Math.abs(space.wrap(p.yaw - before.yaw));
    assert.ok(angle <= 5);
    if (angle > 0.1 && distance(p, before) > 0.1) turning++;
    lateral = Math.max(lateral, Math.abs(p.x));
    check(s, motion.poses);
  }
  assert.ok(lateral > 94 && turning > 20);
  assert.ok(distance(p, { x: 0, z: 175 }) < 50);
  const stopped = { ...p };
  motion.tick(0);
  assert.deepEqual(p, stopped);
  motion.tick(1 / 30);
  assert.notEqual(p.mood, 'treat');
  motion.tick(5);
  assert.ok(distance(p, stopped) > 20);
  assert.equal(space.pack(s), saved);
});

test('Испуг локален, сбрасывается, имеет приоритет над морковкой и не сдвигает снегиря', () => {
  const s = scene([item(0, -90, 0), item(2, 90, 0), item(3, 0, 0, 0), item(1, 390, 0)]);
  const motion = space.walkers(s);
  const [left, right, bird, far] = motion.poses;
  assert.equal(new Set(motion.poses.map((p) => p.trait)).size, 3);
  motion.react('treat', 0, 0);
  motion.react('scare', 0, 0);
  motion.tick(1);
  assert.ok(left.x < -120 && right.x > 110);
  assert.ok([left, right, bird].every((p) => p.mood === 'scare' && p.express > 0));
  assert.notEqual(far.mood, 'scare');
  motion.tick(1.2);
  assert.equal(bird.mood, 'treat');
  assert.equal(distance(bird, s.items[2]), 0);
  motion.react('clear');
  motion.tick(0.1);
  assert.ok(motion.poses.every((p) => !['treat', 'scare'].includes(p.mood)));
});

test('Общение сближает соседей, сохраняет личное место и отключается', () => {
  const s = scene([item(1, 0, 0, 0), item(2, 0, 200)]);
  const group = space.walkers(s),
    alone = space.walkers({ ...s, social: 0 });
  let greeted = false;
  for (let i = 0; i < 165; i++) {
    group.tick(1 / 30);
    alone.tick(1 / 30);
    check(s, group.poses);
    if (group.poses[1].mood === 'greet') greeted = true;
    assert.notEqual(alone.poses[1].mood, 'greet');
  }
  assert.ok(greeted);
  assert.ok(distance(...group.poses) + 60 < distance(...alone.poses));
});

test('Выход из кармана между подарками при приманке за стенкой', () => {
  const items = [item(1, 0, 0)];
  for (const x of [-72, 0, 72]) items.push(item(5, x, 72, 0));
  for (const x of [-72, 72]) for (const z of [-72, 0]) items.push(item(5, x, z, 0));
  const s = scene(items),
    motion = space.walkers(s);
  motion.react('treat', 0, 250);
  let free = false;
  for (let i = 0; i < 360; i++) {
    motion.tick(1 / 30);
    check(s, motion.poses);
    if (motion.poses[0].z < -110) free = true;
  }
  assert.ok(free);
});

test('Ветер и уклон меняют темп, пауза и выбор замораживают позицию', () => {
  const s = scene([item(2, 0, 0, 2, 90)]);
  function run(opts) {
    const motion = space.walkers({ ...s, ...opts }),
      p = motion.poses[0];
    motion.react('treat', 300, 0);
    motion.tick(1);
    const x = p.x;
    motion.tick(2, 0);
    assert.equal(p.x, x);
    assert.equal(p.walking, 0);
    motion.tick(8.95);
    assert.equal(p.mood, 'treat');
    assert.ok(distance(p, s.items[0]) <= 240);
    motion.tick(0.1);
    assert.notEqual(p.mood, 'treat');
    return x;
  }
  assert.ok(run({ wind: 100 }) > run({ wind: -100 }));
  assert.ok(run({ landX: 2, relief: 100 }) > run({ landX: 1, relief: 100 }));
});

test('300 гуляющих и 100 украшений. Сближение у морковки и разбег без столкновений', () => {
  const s = scene([]);
  Object.assign(s, { width: 28, depth: 22, speed: 180 });
  for (let i = 0; i < 400; i++) {
    const x = ((i % 20) - 10) * 110,
      z = (Math.floor(i / 20) - 10) * 90;
    s.items.push(item(i < 300 ? i % 3 : 5, x, z, i < 300 ? 4 : 0, 0, 45));
  }
  const motion = space.walkers(s);
  motion.react('treat', 0, 0);
  for (let i = 0; i < 240; i++) {
    if (i === 120) motion.react('scare', 0, 0);
    motion.tick(1 / 30);
    if (i % 24 === 23) check(s, motion.poses);
  }
  assert.ok(motion.poses.slice(0, 300).every((p) => p.phase > 0));
});
