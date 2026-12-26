const { test } = require('node:test');
const assert = require('node:assert/strict');
const legacy = require('../model.js');
const space = require('../space.js');
test('Старые ссылки и галерея открываются в 3D, новые передают пространство и позу', () => {
  const original = legacy.fresh(),
    link = legacy.pack(original);
  const s = space.unpack(link);
  assert.deepEqual(s, space.upgrade(original));
  assert.equal(s.items[4].sx, 118);
  assert.equal(s.items[4].type, 0);
  assert.equal(s.items.length, 8);
  Object.assign(s.items[4], { sx: 147, sy: 102, sz: 74, yaw: -111, roll: 8, pitch: 4, z: -170, walk: 2 });
  s.depth = 17;
  const v2 = space.pack(s);
  assert.match(v2, /^#v2-/);
  assert.deepEqual(space.unpack(v2), s);
  assert.equal(space.unpack(v2.slice(0, -5)), null);
  assert.equal(space.unpack('#v2-xxx'), null);
  assert.equal(space.unpack('#v1-AAABQQ').name, 'A');
  assert.equal(legacy.pack(original), link);
});
test('Границы удерживают модель целиком. Снеговик опирается на снег. Декор можно подвесить', () => {
  const s = space.fresh(),
    q = s.items[4];
  Object.assign(q, { x: 1400, z: -900, yaw: 572, roll: 69, lift: 800, sy: 250 });
  const a = space.fit(s, q);
  assert.equal(a.lift, 0);
  assert.ok(a.x < 640 && a.z > -440);
  assert.equal(a.yaw, -148);
  assert.ok(a.roll <= 18 && a.sy <= 220);
  const box = space.fit(s, { ...s.items[1], lift: 123 });
  assert.equal(box.lift, 123);
  assert.equal(space.ground(s, 0, 0), 0);
  s.landX = 1;
  s.relief = 100;
  assert.notEqual(space.ground(s, -4, 0), space.ground(s, 4, 0));
});
test('Прогулка не меняет ссылку, обходит декор и останавливается при выборе', () => {
  const s = space.arrange(space.fresh()),
    q = s.items[4],
    original = space.pack(s),
    motion = space.walkers(s);
  const a = motion.poses[4];
  let far = 0;
  for (let f = 0; f < 1200; f++) {
    motion.tick(1 / 30, -1);
    far = Math.max(far, Math.hypot(a.x - q.x, a.z - q.z));
    for (const [j, o] of motion.poses.entries())
      if (j !== 4) assert.ok(!space.conflict({ ...q, x: a.x, z: a.z }, { ...s.items[j], x: o.x, z: o.z }));
  }
  assert.ok(far > 30 && far <= 121);
  const frozen = [a.x, a.z, a.yaw];
  for (let i = 0; i < 80; i++) motion.tick(1 / 30, 4);
  assert.deepEqual([a.x, a.z, a.yaw], frozen);
  assert.equal(space.pack(s), original);
  assert.equal(space.place(s, { ...q }, -1, true), null);
});
test('Высота декора учитывает рельеф, опору и потолок', () => {
  const s = space.fresh(true);
  const tree = space.fit(s, { ...space.fresh().items[0], lift: 680 });
  assert.equal(tree.lift, 120);
  const gift = space.fit(s, { ...space.fresh().items[1], x: 0, z: 0, lift: 180 });
  s.items.push(gift);
  assert.equal(space.support(s, 0), 'cord');
  s.items.push({ ...gift, lift: 96 });
  assert.equal(space.support(s, 0), 'object');
  s.items = [tree];
  assert.equal(space.support(s, 0), 'drift');
  assert.ok(space.bounds(tree).h + tree.lift / 100 <= s.height);
});
test('До 300 обитателей и 100 украшений сохраняются в ссылку независимо от квоты другой группы', () => {
  const s = space.fresh(true);
  Object.assign(s, { width: 28, depth: 22 });
  const template = space.fresh().items;
  for (let i = 0; i < 400; i++) {
    const k = i < 300 ? 4 : 1;
    s.items.push({
      ...template[k],
      x: ((i % 20) - 10) * 100,
      z: (Math.floor(i / 20) - 10) * 90,
      sx: 45,
      sy: 45,
      sz: 45,
    });
  }
  assert.deepEqual(space.unpack(space.pack(s)), s);
  assert.equal(space.hasRoom(s, 1), false);
  assert.equal(space.hasRoom(s, 7), false);
  s.items.pop();
  assert.equal(space.hasRoom(s, 7), true);
  assert.equal(space.hasRoom(s, 0), false);
});
