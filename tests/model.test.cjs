const { test } = require('node:test');
const assert = require('node:assert/strict');
const yard = require('../model.js');
test('Ссылка передаёт независимую копию двора', () => {
  const original = yard.fresh();
  const next = yard.unpack(yard.pack(original));
  assert.deepEqual(next, original);
  next.items[0].x = 0;
  assert.notEqual(next.items[0].x, original.items[0].x);
});
test('Пустой двор и совместимость ссылок v1', () => {
  const sample = { name: 'A', bg: 0, weather: 0, items: [] };
  assert.deepEqual(yard.unpack('#v1-AAABQQ'), sample);
  assert.equal(yard.pack(sample), '#v1-AAABQQ');
  const scene = yard.fresh(true);
  assert.deepEqual(yard.unpack(yard.pack(scene)), scene);
});
test('Все виды предметов, цвета, позы и крайние координаты', () => {
  const scene = yard.fresh(true);
  scene.name = 'Зима № 2 ☀️ / дворик';
  for (let i = 0; i < yard.maxItems; i++) {
    scene.items.push(
      yard.item(
        i % yard.types.length,
        i % 2 ? 1000 : 0,
        i % 3 ? 0 : 1000,
        i % 2 ? 45 : 175,
        i % 7,
        i % 6,
        i % 4,
        (i + 2) % 4,
        i % 2,
        (i + 3) % 7
      )
    );
  }
  for (const name of [scene.name, '🧣'.repeat(32)]) {
    for (let i = 0; i < 12; i++) {
      Object.assign(scene, { name, bg: i % 3, weather: i % 4 });
      const link = yard.pack(scene);
      assert.match(link, /^#v1-[A-Za-z0-9_-]{1,920}$/);
      assert.deepEqual(yard.unpack(link), scene);
    }
  }
});
test('Повреждённая или слишком длинная ссылка не открывается', () => {
  for (const hash of [
    '',
    '#v2-AAABQQ',
    '#v1-',
    'invalid',
    '#v1-AAABQQxx',
    '#v1-BQABQQ',
    '#v1-' + 'a'.repeat(13000),
    '#v1-💥💥💥',
  ]) {
    assert.equal(yard.unpack(hash), null);
  }
  for (const bad of [
    { x: -1 },
    { x: 1001 },
    { size: 44 },
    { type: 11 },
    { type: 1.75 },
    { hat: 6 },
    { color: 7 },
    { wool: 7 },
    { face: 4 },
    { arm: 4 },
    { flip: 2 },
  ]) {
    const scene = yard.fresh();
    Object.assign(scene.items[0], bad);
    assert.throws(() => yard.pack(scene));
  }
  const huge = yard.fresh(true);
  huge.items = Array.from({ length: 61 }, () => yard.item(0, 0, 0));
  assert.throws(() => yard.pack(huge));
});
