'use strict';
const Studio = (() => {
  const S = typeof module === 'object' ? require('./space.js') : Space;
  const fields = { social: 1, cycle: 0, twinkle: 1, rays: 45 };
  const num = (n, max = 1) => Number.isInteger(n) && n >= 0 && n <= max;
  function camera(v) {
    if (v === null) return true;
    if (!Array.isArray(v) || v.length !== 6 || !v.every((x) => Number.isFinite(x) && Math.abs(x) <= 200))
      return false;
    return Math.hypot(v[0] - v[3], v[1] - v[4], v[2] - v[5]) >= 0.98;
  }
  function valid(s) {
    return (
      S.valid(s) &&
      Object.keys(fields).every((k) => num(s[k], k === 'rays' ? 100 : 1)) &&
      Array.isArray(s.shots) &&
      s.shots.length === 3 &&
      s.shots.every(camera) &&
      s.items.filter((q) => q.follow).length <= 1 &&
      s.items.every(
        (q) =>
          (!q.follow || (q.follow === true && S.isResident(q.type))) &&
          num(q.extra, 5) &&
          typeof q.label === 'string' &&
          q.label.length <= 32 &&
          !/[\x00-\x1f]/.test(q.label)
      )
    );
  }
  function cleanLabel(text) {
    return text.replace(/[\x00-\x1f]/g, ' ');
  }
  function normalized(q) {
    // Older editors could save a pasted tab in local storage, then reject the entire yard.
    const result = { extra: 0, label: '', ...q };
    if (typeof result.label === 'string') result.label = cleanLabel(result.label);
    return result;
  }
  function upgrade(input) {
    const old = S.upgrade(input);
    if (!old) return null;
    const result = { ...fields, shots: [null, null, null], ...old, items: old.items.map(normalized) };
    if (!valid(result)) return null;
    return result;
  }
  function fresh(...args) {
    return upgrade(S.fresh(...args));
  }
  function convert(...args) {
    return normalized({ ...S.convert(...args), extra: args[0].extra || 0 });
  }
  function pack(s) {
    if (!valid(s)) throw Error('Неверные параметры');
    const extras = [];
    s.items.forEach((q, i) => {
      if (q.label || q.extra) extras.push([i, q.extra, q.label]);
    });
    const data = [s.social, s.cycle, s.twinkle, s.rays, s.shots, extras];
    const followed = s.items.findIndex((q) => q.follow);
    if (followed >= 0) data.push(followed);
    const raw = new TextEncoder().encode(JSON.stringify(data));
    let txt = '';
    for (const c of raw) txt += String.fromCharCode(c);
    return (
      S.pack(s).replace('v2-', followed >= 0 ? 'v4-' : 'v3-') +
      '.' +
      btoa(txt).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
    );
  }
  function unpack(hash) {
    try {
      return decode(hash);
    } catch {
      return null;
    }
  }
  function decode(hash) {
    if (typeof hash !== 'string' || hash.length > 160000) throw Error('Слишком длинная ссылка');
    const hasFollow = hash.startsWith('#v4-');
    if (!hasFollow && !/^#v3-/.test(hash)) return upgrade(S.unpack(hash));
    const parts = hash.split('.');
    if (parts.length !== 2 || !/^[a-zA-Z0-9_-]+$/.test(parts[1])) throw Error('Формат ссылки');
    const s = upgrade(S.unpack(parts[0].replace(/^#v[34]-/, '#v2-')));
    const bytes = Uint8Array.from(atob(parts[1].replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0)
    );
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (
      !Array.isArray(data) ||
      data.length !== (hasFollow ? 7 : 6) ||
      !Array.isArray(data[5]) ||
      data[5].length > s.items.length
    )
      throw Error('Формат снимка');
    const [social, cycle, twinkle, rays, shots, extras] = data;
    Object.assign(s, { social, cycle, twinkle, rays, shots });
    if (hasFollow) {
      const index = data[6];
      if (!num(index, s.items.length - 1)) throw Error('Неизвестный герой');
      s.items[index].follow = true;
    }
    let prev = -1;
    for (const row of extras) {
      if (!Array.isArray(row) || row.length !== 3 || !num(row[0], s.items.length - 1) || row[0] <= prev)
        throw Error('Ошибка списка жителей');
      prev = row[0];
      Object.assign(s.items[prev], { extra: row[1], label: row[2] });
    }
    if (!valid(s)) throw Error('Неверные настройки');
    return s;
  }
  function outfit({ hat, wool, color, arm, face, extra }) {
    return { hat, wool, color, arm, face, extra };
  }
  function dressedAs(person, preset) {
    return Object.entries(outfit(preset)).every(([key, v]) => person[key] === (v ?? 0));
  }
  return { valid, upgrade, fresh, convert, pack, unpack, outfit, dressedAs, cleanLabel };
})();
if (typeof module === 'object') module.exports = Studio;
