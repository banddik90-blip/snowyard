const UI = (() => {
  const paths = {
    skip: '<path d="M5 5l11 7-11 7zM19 5v14"/>',
    views: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16M15 4v16M3 10h18M3 15h18"/>',
    carrot:
      '<path d="M3 21C4 16 7 9 10 8c3-2 8 3 6 6-1 3-8 6-13 7ZM14 8l2-6m0 7 5-6m-4 8 5-2M7 12l2 2m1 4-1-1"/>',
    sliders:
      '<path d="M3 6h5m5 0h8M3 18h10m5 0h3"/><circle cx="10.5" cy="6" r="2.6"/><circle cx="15.5" cy="18" r="2.6"/>',
    layers: '<path d="M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    quality: '<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M9 21h6m-3 0v-3M5 14l4-4 4 3 5-6"/>',
    pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
    front: '<path d="M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10"/>',
    minus: '<path d="M5 12h14"/>',
    gallery:
      '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    play: '<path d="M7 5Q7 3 9 4L20 11Q21 12 20 13L9 20Q7 21 7 19Z" fill="currentColor"/>',
    share:
      '<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="12" r="3"/><path d="M9 10.5l6-4m-6 7l6 4"/>',
    undo: '<path d="M9 5l-6 6 6 6M4 11h10q7 0 7 8"/>',
    redo: '<path d="M15 5l6 6-6 6m5-6H10q-7 0-7 8"/>',
    full: '<path d="M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5m0 6v5q0 1-1 1h-5m-6 0H4q-1 0-1-1v-5"/>',
    exit: '<path d="M3 8h5V3m8 0v5h5m0 8h-5v5M3 16h5v5"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 13.7M12 17v.15"/>',
    edit: '<path d="M4 15L16 3Q17 2 18 3L21 6Q22 7 21 8L9 20L3 21ZM14 5L19 10"/>',
    close: '<path d="M6 6l12 12M6 18L18 6"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M4 16q-1-.3-1-2V6q0-3 3-3h8q2 0 2 1"/>',
    flip: '<path d="M12 3v18m-4-3H2L8 7Zm8 0h6L16 7Z"/>',
    trash: '<path d="M3 6h18M10 3h4M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    zoom: '<circle cx="10" cy="10" r="7"/><path d="M7 10h6m2 5l6 6"/>',
    camera:
      '<rect x="2" y="6" width="20" height="15" rx="4"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',
    ok: '<path d="M4 12l5 5L20 6"/>',
    link: '<path d="M10 7l2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2M9 15l6-6"/>',
    size: '<path d="M3 14v7h7M14 3h7v7M4 20L20 4"/>',
  };
  const icon = (key) =>
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[key]}</svg>`;
  const btn = (act, key, label, style = '', text = false) =>
    `<button type="button" class="${style}" data-do="${act}" aria-label="${label}" title="${label}">${icon(key)}${text ? label : ''}</button>`;
  const tabs = ['Снеговики', 'Друзья', 'Декор', 'Погода', 'Пейзаж'];
  const sky = ['Сумерки', 'Утро', 'Сияние'];
  const snow = ['Ясно', 'Снежок', 'Снегопад', 'Метель'];
  const tile = (i, v) =>
    `<button type="button" data-tab="${i}" aria-expanded="false"><span>${v}</span>${tabs[i]}</button>`;
  const miniature = (id, content) =>
    `<svg viewBox="0 0 70 60" aria-hidden="true"><defs><linearGradient id="cloud${id}" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".7" stop-color="#c5e7ff"/><stop offset="1" stop-color="#88b3fb"/></linearGradient></defs>${content}</svg>`;
  function snowIcon(i, id = i) {
    const sun =
      '<g stroke="#ffac18" stroke-width="4" stroke-linecap="round"><circle fill="#ffda4b" cx="25" cy="21" r="12"/><path d="M25 1v3m14 3l-2 2M5 21h3m5-12l-2-2m14 34v-3m14-3l-2-2m8-12h-3M11 35l2-2"/></g>';
    const cloud = `<path fill="url(#cloud${id})" stroke="#90b5ed" stroke-width="1.2" d="M18 40C2 39 5 20 18 19C22 0 46 -1 51 18C69 17 70 39 56 40Z"/>`;
    const drops = Array.from(
      { length: 3 },
      (_, j) =>
        `<path stroke="#3893ed" stroke-width="2.7" stroke-linecap="round" transform="translate(${21 + j * 15} ${47 + (j % 2) * 6})" d="M-4 -2L4 2M-4 2L4 -2M0 -4V4"/>`
    ).join('');
    return miniature(
      id,
      i === 0
        ? '<g transform="translate(-1 0) scale(1.44)">' + sun + '</g>'
        : (i === 1 ? sun : '') +
            cloud +
            (i === 3
              ? '<path stroke="#488bef" fill="none" stroke-width="3" stroke-linecap="round" d="M11 47h38q11 0 8-7M19 54h21q9 0 5 4"/>'
              : drops)
    );
  }
  const mountains = miniature(
    'hill',
    `<circle cx="45" cy="15" r="12" fill="#ffcb46"/><path fill="#5276cc" d="M2 50L23 10Q25 6 28 10L45 37L52 22L68 50Z"/><path fill="#92c8ff" d="M3 49L24 11L16 50ZM28 48L51 22L44 50Z"/><path fill="#ebfbff" d="M15 25L24 8Q25 6 28 9L38 26L26 21L23 28L21 22ZM42 32L51 19L58 32L51 29L48 34L47 28Z"/><path fill="#29908f" d="M3 43Q16 32 40 44Q51 49 67 41L67 51Q31 59 3 51Z"/><path fill="url(#cloudhill)" d="M1 48Q26 42 46 48T68 48L68 54Q31 59 1 54Z"/>`
  );
  const preset = [
    Yard.item(0, 0, 0),
    Yard.item(0, 0, 0, 100, 1, 2, 0, 1, 0, 6),
    Yard.item(0, 0, 0, 100, 2, 1, 1),
    Yard.item(0, 0, 0, 100, 3, 4, 2, 1),
    Yard.item(0, 0, 0, 100, 4, 3, 3, 2),
    Yard.item(0, 0, 0, 100, 5, 5),
  ];
  const options = [
    preset,
    [1, 2, 3, Space.goose].map((t) => Yard.item(t, 0, 0, 100, t === 3 || t === Space.goose ? 0 : 3)),
    [4, 10, 5, 6, 7, 9, 8].map((t) => Yard.item(t, 0, 0)),
  ];
  const presets = ['Помпон', 'Денди', 'Весельчак', 'Ведёрко', 'Морозко', 'Снежок'];
  const groups = ['Классика', 'Спорт', 'Праздник', 'Клуб', 'Сказка'];
  // Six curated looks per collection. A look remains editable after placement.
  const looks = [
    ['Лыжник', 4, 0, 1, 1, 1, 2],
    ['Хоккеист', 0, 4, 0, 0, 4, 2],
    ['Чемпион', 3, 1, 2, 2, 3, 5],
    ['Альпинист', 6, 0, 3, 0, 2, 2],
    ['Слалом', 5, 1, 0, 1, 5, 2],
    ['Тренер', 1, 5, 1, 3, 0, 3],
    ['Санта', 0, 3, 0, 2, 0, 3],
    ['Хлопушка', 3, 3, 1, 1, 5, 5],
    ['Звёздочка', 2, 0, 2, 2, 4, 5],
    ['Сюрприз', 4, 4, 3, 0, 0, 1],
    ['Конфетти', 5, 2, 1, 2, 2, 5],
    ['Мандарин', 3, 0, 0, 1, 3, 1],
    ['Профессор', 6, 2, 0, 3, 6, 1],
    ['Диджей', 1, 1, 1, 2, 6, 4],
    ['Артист', 5, 5, 2, 0, 0, 3],
    ['Ведущий', 4, 2, 1, 2, 6, 4],
    ['Поэт', 2, 1, 3, 3, 6, 1],
    ['Дирижёр', 0, 2, 2, 1, 6, 3],
    ['Чародей', 2, 3, 0, 1, 2, 3],
    ['Полюс', 4, 5, 3, 2, 0, 5],
    ['Эльф', 1, 3, 1, 0, 1, 1],
    ['Рыцарь', 6, 4, 2, 3, 6, 5],
    ['Снежинка', 1, 0, 0, 2, 5, 5],
    ['Капитан', 0, 4, 0, 1, 1, 3],
  ];
  for (const [name, color, hat, face, arm, wool, extra] of looks) {
    presets.push(name);
    preset.push({ ...Yard.item(0, 0, 0, 100, color, hat, face, arm, 0, wool), extra });
  }
  const dock = [
    Art.svg(preset[0], 'avatar'),
    Art.svg(options[1][1]),
    Art.svg(options[2][0]),
    snowIcon(1, 'dock'),
    mountains,
  ]
    .map((s, i) => tile(i, s))
    .join('');
  function palette(i, scene) {
    const rows =
      i === 3 ? snow : i === 4 ? sky : options[i].map((q, j) => (i ? Space.types[q.type] : presets[j]));
    return `<div class="strip">${rows
      .map((n, j) => {
        const pic =
          i === 4
            ? `<img src="assets/${Yard.backgrounds[j]}.webp" alt="">`
            : i === 3
              ? snowIcon(j)
              : Art.svg(options[i][j], i === 0 ? 'avatar' : 'full');
        const active = i === 3 ? scene.weather === j : i === 4 ? scene.bg === j : false;
        let count = 0;
        if (i < 3) {
          const q = options[i][j];
          count = scene.items.filter((v) => v.type === q.type && (i !== 0 || Studio.dressedAs(v, q))).length;
        }
        const badge = count ? '<b aria-hidden="true" data-count>' + count + '</b>' : '';
        return `<button data-pick="${j}" aria-label="${n}" title="${n}${i < 3 ? ' · во дворе ' + count : ''}" class="${active ? 'on' : ''}"><span>${pic}</span>${n}${badge}</button>`;
      })
      .join('')}</div>${btn('close', 'close', 'Закрыть', 'quiet')}`;
  }
  function optionsRow(q, key, labels, html) {
    return `<div class="choices ${key}">${labels.map((n, j) => `<button data-set="${key}" data-val="${j}" aria-label="${n}" title="${n}" aria-pressed="${q[key] === j}">${html(j)}</button>`).join('')}</div>`;
  }
  function swatches(q, key) {
    return optionsRow(
      q,
      key,
      Yard.colors,
      (j) => `<i style="background:${Art.colors[j]}">${q[key] === j ? icon('ok') : ''}</i>`
    );
  }
  function editor(q, page) {
    const parts = ['Шапка', 'Шарф', 'Лицо', 'Руки', 'Детали'];
    const detail = ['Без деталей', 'Круглые очки', 'Маска лыжника', 'Усы', 'Гарнитура', 'Брошь'];
    const choice = !q.type
      ? `<div class="sections">${parts.map((n, i) => `<button data-part="${i}" aria-pressed="${page === i}">${n}</button>`).join('')}</div>` +
        [
          () =>
            optionsRow(q, 'hat', Yard.hats, (i) => Art.svg({ ...q, hat: i }, 'hat')) +
            (q.hat === 5 ? '' : swatches(q, 'wool')),
          () => swatches(q, 'color'),
          () => optionsRow(q, 'face', Yard.faces, (i) => Art.svg({ ...q, face: i }, 'face')),
          () => optionsRow(q, 'arm', Yard.arms, (i) => Art.svg({ ...q, arm: i })),
          () => optionsRow(q, 'extra', detail, (i) => detail[i]),
        ][page]()
      : [1, 2, 3, 4, 5, Space.goose].includes(q.type)
        ? swatches(q, 'color')
        : '';
    const top = `<div class="row"><h2>${Space.types[q.type]}</h2><div class="actions">
      ${btn('flip', 'flip', 'Отразить')}${btn('clone', 'copy', 'Сделать дубликат')}${btn('delete', 'trash', 'Убрать', 'bad')}${btn('close', 'close', 'Готово', 'done')}
    </div></div>`;
    return { top, dress: choice };
  }
  const touch = () => document.documentElement.dataset.input === 'touch';
  return { touch, icon, btn, groups, options, dock, palette, editor };
})();
