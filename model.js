/* Scene format v1. Positions are thousandths of the usable snowfield. */
const Yard = (() => {
  const maxItems = 60,
    maxYards = 20;
  const backgrounds = ['evening', 'morning', 'aurora'];
  const types = [
    'Снеговик',
    'Зайчик',
    'Пингвин',
    'Снегирь',
    'Ёлочка',
    'Подарок',
    'Фонарь',
    'Санки',
    'Снежки',
    'Леденец',
    'Ёлка в снегу',
  ];
  const colors = ['Красный', 'Бирюзовый', 'Сиреневый', 'Мандариновый', 'Синий', 'Розовый', 'Графитовый'];
  const hats = ['Шапка', 'Наушники', 'Цилиндр', 'Колпак', 'Ведро', 'Без шапки'];
  const faces = ['Улыбка', 'Смех', 'Подмигивает', 'Удивление'];
  const arms = ['Варежки', 'Веточки', 'Машет', 'За спиной'];
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  function item(type, x, y, size = 100, color = 0, hat = 0, face = 0, arm = 0, flip = 0, wool = color) {
    return { type, x, y, size, color, hat, face, arm, flip, wool };
  }
  function fresh(empty = false) {
    return {
      name: 'Мой дворик',
      bg: 0,
      weather: 1,
      items: empty
        ? []
        : [
            item(4, 107, 299, 107),
            item(5, 153, 463, 90, 0),
            item(5, 108, 512, 66, 2),
            item(0, 276, 518, 90, 1, 2, 0, 1, 0, 6),
            item(0, 504, 706, 118, 0, 0, 0, 2),
            item(0, 725, 427, 86, 2, 1, 1, 0, 1),
            item(1, 836, 763, 112, 3, 0, 0, 0, 1),
            item(8, 362, 856, 95),
          ],
    };
  }
  function valid(scene) {
    const n = (v, max, min = 0) => Number.isInteger(v) && v >= min && v <= max;
    return (
      !!scene &&
      typeof scene.name === 'string' &&
      scene.name.trim().length > 0 &&
      Array.from(scene.name).length <= 32 &&
      n(scene.bg, backgrounds.length - 1) &&
      n(scene.weather, 3) &&
      Array.isArray(scene.items) &&
      scene.items.length <= maxItems &&
      scene.items.every(
        (q) =>
          q &&
          n(q.type, types.length - 1) &&
          n(q.x, 1000) &&
          n(q.y, 1000) &&
          n(q.size, 175, 45) &&
          n(q.color, 6) &&
          n(q.hat, 5) &&
          n(q.face, 3) &&
          n(q.arm, 3) &&
          n(q.flip, 1) &&
          n(q.wool, 6)
      )
    );
  }
  // 9 bytes per item. One scene fits comfortably in a message even at the limit.
  function pack(scene) {
    if (!valid(scene)) throw new Error('Invalid scene');
    const name = new TextEncoder().encode(scene.name);
    const bytes = [scene.bg, scene.weather, name.length, ...name];
    for (const q of scene.items)
      bytes.push(
        q.type,
        q.x >> 8,
        q.x & 255,
        q.y >> 8,
        q.y & 255,
        q.size,
        q.color * 8 + q.wool,
        q.hat * 2 + q.flip,
        q.face * 4 + q.arm
      );
    return (
      '#v1-' +
      btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '')
    );
  }
  function unpack(hash) {
    if (!/^#v1-[A-Za-z0-9_-]{6,920}$/.test(hash)) return null;
    try {
      const buf = Uint8Array.from(atob(hash.slice(4).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
        c.charCodeAt(0)
      );
      const [bg, weather, len] = buf;
      let i = 3 + len;
      if (i > buf.length || (buf.length - i) % 9) return null;
      const name = new TextDecoder('utf-8', { fatal: true }).decode(buf.slice(3, i));
      const items = [];
      for (; i < buf.length; i += 9) {
        const [type, xh, xl, yh, yl, size, p, h, f] = buf.subarray(i);
        items.push(
          item(type, xh * 256 + xl, yh * 256 + yl, size, p >> 3, h >> 1, f >> 2, f & 3, h & 1, p & 7)
        );
      }
      const scene = { name, bg, weather, items };
      return valid(scene) ? scene : null;
    } catch {
      return null;
    }
  }
  return {
    fresh,
    valid,
    clamp,
    item,
    pack,
    unpack,
    maxItems,
    maxYards,
    backgrounds,
    types,
    colors,
    hats,
    faces,
    arms,
  };
})();
if (typeof module !== 'undefined') module.exports = Yard;
