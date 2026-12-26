const { test } = require('node:test');
const assert = require('node:assert/strict');
const Yard = require('../model.js');
const S = require('../space.js');
const Studio = require('../studio.js');
test('Праздничный гусь считается жителем, ходит по снегу и сохраняет место в ссылке', () => {
  const s = Studio.fresh(true);
  const type = S.types.indexOf('Гусь');
  assert.equal(type, 11);
  const q = Studio.convert(Yard.item(type, 500, 540));
  q.label = 'Гоша';
  q.lift = 71;
  q.roll = 60;
  const placed = S.place(s, q);
  assert.equal(placed.lift, 0);
  assert.equal(placed.roll, 15);
  assert.ok(placed.walk > 0);
  s.items.push(placed);
  assert.equal(S.count(s), 1);
  const link = Studio.pack(s);
  assert.deepEqual(Studio.unpack(link).items[0], placed);
  const life = S.walkers(s),
    pose = life.poses[0];
  life.react('treat', 94, 0);
  for (let i = 0; i < 100; i++) life.tick(0.04);
  assert.ok(pose.x > 12);
  const at = [pose.x, pose.z];
  life.tick(0.5, 0);
  assert.deepEqual([pose.x, pose.z], at);
  assert.equal(Studio.pack(s), link);
});
test('Ссылка помнит второго гуся и отклоняет несуществующую цель слежения', () => {
  const s = Studio.fresh(true);
  for (const x of [-500, 500]) s.items.push({ ...Studio.convert(Yard.item(S.goose, 500, 540)), x });
  s.items[1].follow = true;
  const link = Studio.pack(s);
  assert.match(link, /^#v4-/);
  assert.equal(
    Studio.unpack(link).items.findIndex((v) => v.follow),
    1
  );
  const [base, meta] = link.split('.');
  const record = JSON.parse(Buffer.from(meta, 'base64url').toString('utf8'));
  record[6] = 2;
  assert.equal(Studio.unpack(base + '.' + Buffer.from(JSON.stringify(record)).toString('base64url')), null);
  s.items[0].follow = true;
  assert.equal(Studio.valid(s), false);
  delete s.items[0].follow;
  s.items.splice(0, 1);
  assert.equal(Studio.unpack(Studio.pack(s)).items[0].follow, true);
  delete s.items[0].follow;
  assert.match(Studio.pack(s), /^#v3-/);
});
