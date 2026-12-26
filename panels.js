const Panels = (() => {
  const { btn, icon } = UI;
  const row = (k, name, v, from, to, unit = '', world = false) =>
    `<div class="meter"><span id="meter-${k}">${name}</span><button data-step="-1" aria-label="Уменьшить" aria-describedby="meter-${k}">−</button><input aria-label="${name}" type="range" ${world ? 'data-env' : 'data-value'}="${k}" value="${v}" min="${from}" max="${to}"><output data-unit="${unit}">${v}${unit}</output><button data-step="1" aria-label="Увеличить" aria-describedby="meter-${k}">+</button></div>`;
  const list = (key, s, name, choices) =>
    `<label class="setting">${name}<select data-env="${key}" aria-label="${name}">${choices.map((n, i) => `<option value="${i}" ${i === s[key] ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  function environment(s, page) {
    const range = (k, name, unit = '') => row(k, name, s[k], ...Space.world[k].slice(0, 2), unit, true);
    const h = ['Размер', 'Снег', 'Свет', 'Эффекты'];
    const chips = (pairs, attr) =>
      `<div class="presets">${pairs.map(([label, i]) => `<button data-${attr}="${i}">${label}</button>`).join('')}</div>`;
    return `<div class="row"><h2>Зимний двор</h2>${btn('close', 'close', 'Готово', 'quiet')}</div>
  <div class="sections">${h.map((n, i) => `<button data-scene="${i}" aria-pressed="${page === i}">${n}</button>`).join('')}</div>
 <div class="scrollers">${[
   () =>
     '<h3>Границы двора</h3>' +
     chips(
       [
         ['10 × 8', 0],
         ['12 × 9', 1],
         ['14 × 10', 2],
         ['18 × 14', 3],
         ['24 × 18', 4],
       ],
       'extent'
     ) +
     range('width', 'Ширина', ' м') +
     range('depth', 'Глубина', ' м') +
     range('height', 'Высота', ' м') +
     '<h3>Готовые композиции</h3>' +
     chips(
       [
         ['Один снеговик', 4],
         ['Полянка', 0],
         ['На горке', 1],
         ['Вечеринка', 2],
         ['Очистить двор', 3],
       ],
       'layout'
     ) +
     (UI.touch()
       ? '<p>Стрелка «Отменить» вернёт прежнюю расстановку.</p>'
       : '<p>Предыдущую расстановку можно вернуть через Ctrl + Z.</p>'),
   () =>
     list('ground', s, 'Покрытие', [
       'Свежий снег',
       'Иней',
       'Наст',
       'Лёд',
       'Розовый снег',
       'Голубой лёд',
       'Бирюзовый снег',
     ]) +
     list('landX', s, 'По ширине', ['Ровно', 'Вправо', 'Влево', 'Впадина', 'Холм']) +
     list('landZ', s, 'В глубину', ['Ровно', 'К нам', 'От нас', 'Впадина', 'Холм', 'Сугробы']) +
     range('relief', 'Высота холмов', '%') +
     range('sparkle', 'Искры на снегу', '%') +
     list('trails', s, 'Следы', ['Нет', 'Есть']) +
     range('speed', 'Темп прогулок', '%') +
     list('social', s, 'Общение', ['Поодиночке', 'Здороваются']),
   () =>
     list('bg', s, 'Время', ['Сумерки', 'Утро', 'Сияние']) +
     list('cycle', s, 'Смена суток', ['Фиксировано', 'За 3 минуты']) +
     list('twinkle', s, 'Звёзды', ['Нет', 'Мерцают']) +
     row('rays', 'Лучи утром', s.rays, 0, 100, '%', true) +
     list('sky', s, 'Горизонт', ['Панорама', 'Голубой', 'Закат', 'Ночное небо']) +
     list('light', s, 'Яркость', ['Ночь', 'Темнее', 'Обычная', 'Ярче', 'Солнечно']) +
     list('tint', s, 'Оттенок', ['Естественный', 'Янтарный', 'Тёплый', 'Розовый', 'Ледяной', 'Лавандовый']) +
     range('glow', 'Огоньки', '%') +
     range('shimmer', 'Блики', '%'),
   () =>
     list('weather', s, 'Осадки', ['Ясно', 'Снежок', 'Снегопад', 'Метель']) +
     range('wind', 'Ветер') +
     range('gust', 'Порывы', '%') +
     range('fog', 'Туман', '%') +
     range('powder', 'Позёмка', '%') +
     range('frost', 'Иней по краям', '%') +
     '<button data-do="defaults" class="secondary wide">Сбросить эффекты</button>',
 ][page]()}</div>`;
  }
  const fields = {
    x: 'Положение X',
    z: 'Глубина Z',
    lift: 'Высота Y',
    pitch: 'Наклон X',
    yaw: 'Поворот Y',
    roll: 'Наклон Z',
    sx: 'Ширина X',
    sy: 'Высота Y',
    sz: 'Глубина Z',
  };
  function inspector(s, q, mode, page, lock, trait, canPaste) {
    const { top, dress } = UI.editor(q, page);
    const tools = [
      ['direct', 'Вид'],
      ['translate', 'Место'],
      ['rotate', 'Поворот'],
      ['scale', 'Размер'],
    ];
    const tab = `<div class="sections tools">${tools.map(([a, n]) => `<button data-mode="${a}" aria-pressed="${mode === a}">${n}</button>`).join('')}</div>`;
    const meter = (key, name = fields[key]) => {
      const range = Space.properties[key].slice(0, 2);
      if (key === 'x') range.splice(0, 2, -s.width * 50, s.width * 50);
      if (key === 'z') range.splice(0, 2, -s.depth * 50, s.depth * 50);
      if (Space.onFoot(q.type) && ['pitch', 'roll'].includes(key)) range.splice(0, 2, -15, 15);
      if (key === 'lift') range[1] = [4, 6, 7, 8, 10].includes(q.type) ? 120 : s.height * 100;
      return row(
        key,
        name,
        q[key],
        ...range,
        key.startsWith('s') ? '%' : key === 'lift' || key.length === 1 ? ' см' : '°'
      );
    };
    const bird = q.type === 3;
    const activity = bird ? 'Полёт' : 'Прогулка';
    const ranges = [bird ? 'На месте' : 'Стоит на месте', 'Рядом · 1,2 м', 'Недалеко · 2,4 м', 'Вокруг · 3,6 м', 'Далеко · 4,8 м'];
    const walk = Space.isResident(q.type)
      ? `<label class="setting">${activity}<select aria-label="${activity}" data-value="walk">${ranges.map((n, i) => `<option value="${i}" ${i === q.walk ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` +
        (bird ? '<button class="slim wide" data-do="fly">Взлететь</button>' : '')
      : '';
    let body;
    if (mode === 'direct')
      body =
        (Space.isResident(q.type)
          ? '<label class="resident"><input id="residentName" maxlength="32" aria-label="Имя жителя" placeholder="Дать имя"><span>' +
            trait +
            '</span></label>'
          : '') +
        dress +
        (q.type === 0
          ? '<div class="outfit"><button data-do="copyDress" class="slim">Копировать наряд</button><button data-do="pasteDress" class="slim" ' +
            (canPaste ? '' : 'disabled') +
            '>Примерить</button></div><button data-do="randomDress" class="slim wide">Случайный наряд</button>'
          : '') +
        walk +
        row('size', 'Общий размер', q.sx, 35, 220, '%') +
        meter('yaw');
    if (mode === 'translate')
      body =
        meter('x') +
        meter('z') +
        (!Space.onFoot(q.type)
          ? meter('lift') +
            '<p>' +
            ([5, 9, Space.bauble].includes(q.type)
              ? 'Над снегом появляется подвес.'
              : q.type === 3
                ? 'Сюда снегирь вернётся после полёта.'
                : 'Снизу вырастает снежная опора до 120 см.') +
            '</p><button class="slim" data-do="ground">На поверхность</button>'
          : '<p>Снеговики и зверята опираются на снег. Высота следует рельефу.</p>') +
        walk;
    if (mode === 'rotate')
      body =
        meter('pitch') +
        meter('yaw') +
        meter('roll') +
        '<button class="slim" data-do="upright">Выпрямить</button>';
    if (mode === 'scale')
      body =
        `<label class="check"><input id="linked" type="checkbox" ${lock ? 'checked' : ''}> Сохранять пропорции</label>` +
        meter('sx') +
        meter('sy') +
        meter('sz') +
        '<button class="slim" data-do="original">Исходный размер</button>';
    return (
      top +
      tab +
      '<div class="scrollers">' +
      body +
      '</div><div class="insBottom"><button class="slim" data-do="look">Рассмотреть</button><button class="slim" data-do="front">Весь двор</button></div>'
    );
  }
  function catalog(s) {
    const safe = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `<div class="row"><h2>В моём дворе · ${s.items.length}</h2>${btn('close', 'close', 'Закрыть', 'quiet')}</div>
 <div class="manage"><select aria-label="Группа предметов" id="kind"><option value="">Все виды</option>${[...new Set(s.items.map((q) => q.type))].map((t) => '<option value="' + t + '">' + Space.types[t] + ' · ' + s.items.filter((q) => q.type === t).length + '</option>').join('')}</select>
 <button class="slim" disabled data-do="removeGroup">Убрать группу</button></div>
 <input type="search" id="filter" placeholder="Найти предмет" aria-label="Поиск по двору">
 <div class="objectsList">${s.items.map((q, i) => `<div class="objectRow" data-kind="${q.type}" data-name="${Space.types[q.type].toLowerCase()}"><button data-object="${i}">${Art.svg(q, q.type === 0 ? 'avatar' : 'full')} ${safe(q.label) || Space.types[q.type]} ${i + 1}</button><button data-dup="${i}" aria-label="Копия ${i + 1}">${icon('copy')}</button><button data-cut="${i}" aria-label="Убрать ${i + 1}">${icon('trash')}</button></div>`).join('') || '<p>Пока пусто. Выбери персонажа или декор внизу.</p>'}</div>`;
  }
  return { catalog, environment, inspector };
})();
