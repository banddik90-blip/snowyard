const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../space.js');
const Studio = require('../studio.js');
const Yard = require('../model.js');

test('По ссылке передаются все варианты украшений и имя, слежение остаётся за гусем', () => {
  const s = Studio.fresh(true);
  s.items = [{ ...Studio.convert(Yard.item(S.goose, 500, 540)), follow: true }];
  for (let i = 0; i < 12; i++) {
    const ball = S.place(s, {
      ...Studio.convert(Yard.item(S.bauble, 500, 540, 82, i % 7)),
      extra: i % 6,
      label: 'Награда ' + i,
      lift: 185,
    });
    assert.ok(ball);
    s.items.push(ball);
    assert.equal(S.support(s, i + 1), 'cord');
  }
  assert.equal(S.count(s), 1);
  const link = Studio.pack(s);
  assert.match(link, /^#v4-/);
  const received = Studio.unpack(link);
  assert.deepEqual(received, s);
  assert.equal(Studio.pack(S.arrange(received)), link);
});

test('Записка не изменяет версии адресов и отделяется от двора даже при повреждении', async () => {
  const { readNote } = await import('../invites.js');
  const text = 'С Новым годом! ~ <дом> 🎆';
  const hash = Studio.pack(Studio.fresh());
  assert.deepEqual(readNote(hash), { sceneHash: hash, text: '' });
  assert.deepEqual(readNote(hash + '~' + encodeURIComponent(text)), { sceneHash: hash, text });
  assert.deepEqual(readNote('#~' + encodeURIComponent(text)), { sceneHash: '', text });
  for (const bad of ['%ad', '%', 'a'.repeat(1600)])
    assert.deepEqual(readNote(hash + '~' + bad), { sceneHash: hash, text: '' });
});
