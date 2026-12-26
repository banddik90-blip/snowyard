const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../space.js');
const Studio = require('../studio.js');
test('Сетка 25 см сохраняется при подборе свободного места и на самой границе', () => {
  const s = Studio.fresh();
  for (const x of [0, 0, 6000, -6000]) {
    const q = S.place(s, { ...s.items[4], x, z: 11 }, -1, false, 25);
    assert.ok(q && q.x % 25 === 0 && q.z % 25 === 0);
    assert.ok(!s.items.some((other) => S.conflict(q, other)));
    s.items.push(q);
  }
});
test('Ссылки из 3D-редактора открываются с исходными позициями и новыми настройками по умолчанию', () => {
  const old = S.fresh(),
    raw = S.pack(old);
  const s = Studio.unpack(raw);
  assert.equal(s.social, 1);
  assert.equal(s.rays, 45);
  assert.equal(S.pack(s), raw);
  assert.deepEqual(s.shots, [null, null, null]);
});
test('Имена, аксессуары, три камеры и окружение проходят круг через новую ссылку', () => {
  const s = Studio.fresh();
  Object.assign(s, {
    rays: 12,
    social: 0,
    cycle: 1,
    twinkle: 0,
    shots: [[1, 2, 3, 0, 1.5, 0], null, [5, 6, 7, 0, 0, 0]],
  });
  Object.assign(s.items[0], { label: 'Лёва <3 ⛄', extra: 4 });
  const url = Studio.pack(s);
  assert.match(url, /#v3-/);
  const again = Studio.unpack(url);
  assert.equal(again.items[0].label, 'Лёва <3 ⛄');
  assert.equal(again.items[0].extra, 4);
  assert.equal(Studio.pack(again), url);
  assert.deepEqual(again.shots, s.shots);
  assert.equal(Studio.unpack(url.split('.')[0] + '.AAAA'), null);
  assert.equal(Studio.unpack(''), null);
  s.shots[0][0] = Infinity;
  assert.equal(Studio.valid(s), false);
});
test('Перенос одежды оставляет домашнюю точку, имя, движение и размер', () => {
  const s = Studio.fresh();
  const q = { ...s.items[0], label: 'Лена', extra: 5 };
  const target = { ...q, label: 'Саша', extra: 0, sx: 120, x: 123, walk: 0 };
  assert.deepEqual({ ...target, ...Studio.outfit(q) }, { ...target, extra: 5 });
});
test('Переход с первого редактора, повреждённые ссылки и полный двор с именами', () => {
  const old = require('../model.js');
  const legacy = old.fresh();
  const doc = Studio.unpack(old.pack(legacy));
  assert.equal(doc.name, legacy.name);
  assert.equal(Studio.valid(Studio.upgrade(legacy)), true);
  assert.equal(Studio.unpack('#v3-corrupt'), null);
  const q = doc.items.find((v) => v.type === 0);
  const max = {
    ...doc,
    items: Array.from({ length: 400 }, (_, i) => ({
      ...q,
      type: i < 300 ? 0 : 4,
      label: 'Я'.repeat(32),
      extra: 5,
    })),
  };
  const link = Studio.pack(max);
  assert.equal(Studio.pack(Studio.unpack(link)), link);
  const [base, meta] = link.split('.');
  const record = JSON.parse(Buffer.from(meta, 'base64url').toString('utf8'));
  record[5][0][0] = 501;
  assert.equal(Studio.unpack(base + '.' + Buffer.from(JSON.stringify(record)).toString('base64url')), null);
});
