import { createView } from './view.js';
(() => {
  'use strict';
  if (
    !document
      .querySelector('#canvas')
      .getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })
  ) {
    document.querySelector('#unsupported').hidden = false;
    document.body.classList.add('unsupported');
    return;
  }
  const $ = (s) => document.querySelector(s);
  const { item, backgrounds } = Yard,
    { icon, btn } = UI;
  const dock = $('#dock'),
    palette = $('#palette'),
    editor = $('#editor'),
    modal = $('#modal');
  const savedKey = 'snowyard:gallery:2',
    currentKey = 'snowyard:last:2',
    previewKey = 'snowyard:preview:2:';

  const publicURL = 'https://banddik90-blip.github.io/snowyard/';
  const entryURL = location.protocol === 'file:' ? publicURL : location.origin + location.pathname;
  const copy = (obj) => JSON.parse(JSON.stringify(obj));
  const id = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  let saved = {},
    active,
    scene,
    shared = false,
    watching = false,
    disk = true;
  let selection = -1,
    tab = -1,
    part = 0,
    past = [],
    future = [];
  let toastTimer, sleepTimer, draft;

  dock.innerHTML = UI.dock;
  $('#mascot').innerHTML = Art.svg({ ...item(0), face: 2 }, 'avatar');
  document
    .querySelectorAll('[data-icon]')
    .forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));

  function toast(text) {
    clearTimeout(toastTimer);
    $('#toast').textContent = text;
    $('#toast').classList.add('show');
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3100);
  }
  function load() {
    try {
      const migrate = !localStorage.getItem(savedKey);
      const entries = Object.entries(
        JSON.parse(localStorage.getItem(migrate ? 'snowyard:gallery:1' : savedKey) || '{}')
      ).map(([id, v]) => [id, Space.upgrade(v)]);
      saved = Object.fromEntries(entries.filter(([k, v]) => /^[a-z0-9-]{6,64}$/.test(k) && Space.valid(v)));
      active = localStorage.getItem(migrate ? 'snowyard:last:1' : currentKey);
    } catch {
      disk = false;
    }
    if (!Object.hasOwn(saved, active)) active = Object.keys(saved)[0];
  }
  let previewTimer;
  function preview() {
    clearTimeout(previewTimer);
    if (shared || !scene || !disk) return;
    try {
      localStorage.setItem(previewKey + active, view.shot('image/jpeg', 182));
    } catch {}
  }
  function save() {
    if (shared) return;
    saved[active] = copy(scene);
    try {
      localStorage.setItem(savedKey, JSON.stringify(saved));
      localStorage.setItem(currentKey, active);
      disk = true;
      clearTimeout(previewTimer);
      previewTimer = setTimeout(preview, 950);
    } catch {
      disk = false;
      toast('Браузер не сохранил двор. Скопируй ссылку через «Поделиться».');
    }
  }
  function sync() {
    $('[data-do=undo]').disabled = !past.length;
    $('[data-do=redo]').disabled = !future.length;
  }
  function record(before) {
    if (!before || shared || JSON.stringify(before) === JSON.stringify(scene)) return;
    past.push(before);
    if (past.length > 80) past.shift();
    future = [];
    save();
    sync();
  }
  function historyStep(back) {
    const stack = back ? past : future;
    if (!stack.length || watching) return;
    closeTools();
    (back ? future : past).push(copy(scene));
    scene = stack.pop();
    save();
    render();
    sync();
  }
  function cleanURL() {
    if (location.search || location.hash) history.replaceState(null, '', location.pathname);
  }
  function openScene(next, external = false) {
    shared = external;
    scene = Space.arrange(copy(next));
    past = [];
    future = [];
    closeTools();
    render(true);
    sync();
    if (!external) save();
    watch(external);
  }
  function start() {
    const wall = new URLSearchParams(location.search).has('wallpaper');
    const incoming = Space.unpack(location.hash);
    if (!active) {
      active = id();
      saved[active] = Space.fresh();
    }
    openScene(incoming || saved[active], !!incoming);
    if (location.hash && !incoming) toast('Ссылка повреждена. Открыт твой двор.');
    if (wall) {
      watch(true);
      document.body.classList.add('asleep');
    }
    if (!disk) toast('Хранилище недоступно. Сохрани двор по ссылке.');
  }
  function titleFor(name) {
    const names = Object.values(saved).map((q) => q.name);
    let next = name,
      i = 2;
    while (names.includes(next)) next = Array.from(name).slice(0, 27).join('') + ' ' + i++;
    return next;
  }
  function newScene(value) {
    if (Object.keys(saved).length >= Yard.maxYards) {
      gallery(true);
      return;
    }
    const next = copy(value);
    next.name = titleFor(next.name);
    active = id();
    modal.close();
    cleanURL();
    openScene(next);
  }
  let mode = 'direct',
    linked = false,
    paintType = null,
    brushSize = 0.76,
    brushMode = 'place',
    quantity = 1;
  const view = createView($('#canvas'), {
    camera: (mode) => ($('#cameraPath').value = mode),
    choose,
    modify,
    begin,
    commit,
    paint,
  });
  function render(reset = false) {
    view.update(scene, reset);
    $('#frost').style.opacity = scene.frost / 100;
    $('#total').textContent = scene.items.length;
  }
  function resetView() {
    view.reset();
  }
  function closeTools() {
    commit();
    selection = -1;
    tab = -1;
    paintType = null;
    view.paint('pick');
    view.select(-1);
    editor.hidden = palette.hidden = $('#brushTools').hidden = true;
    editor.replaceChildren();
    palette.replaceChildren();
    dock.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
  }
  function showTab(i) {
    const same = i === tab;
    closeTools();
    if (same) return;
    tab = i;
    dock.children[i].setAttribute('aria-expanded', 'true');
    palette.innerHTML = UI.palette(i, scene);
    if (i <= 2) {
      const tools = document.createElement('div');
      tools.className = 'paletteTools';
      tools.innerHTML = `<input type="search" id="search" placeholder="Поиск" aria-label="Поиск в каталоге"><button data-do="less" aria-label="Меньше">−</button><span id="quantity">${quantity}</span><button data-do="more" aria-label="Больше">+</button><button data-do="list">Во дворе</button>${i === 2 ? '<button data-do="brush" id="brushToggle">Кисть</button>' : ''}`;
      palette.prepend(tools);
      palette.classList.add('hasTools');
    } else palette.classList.remove('hasTools');
    palette.hidden = false;
  }
  function choose(i, dragging = false) {
    if (i < 0) {
      closeTools();
      return;
    }
    if (i !== selection || !dragging) {
      closeTools();
      mode = 'direct';
      part = 0;
    }
    selection = i;
    view.select(i, mode);
    if (!dragging) inspect();
  }
  function inspect() {
    if (selection < 0 || !scene.items[selection]) return;
    editor.className = 'panel edit inspector';
    editor.classList.toggle('opposite', view.screen(selection).x < innerWidth * 0.5);
    editor.innerHTML = Panels.inspector(scene, scene.items[selection], mode, part, linked);
    editor.hidden = false;
  }
  function side(html) {
    editor.className = 'panel edit inspector opposite';
    editor.innerHTML = html;
    editor.hidden = false;
  }
  function config(page = 0) {
    closeTools();
    side(Panels.environment(scene, page));
  }
  function list() {
    closeTools();
    side(Panels.catalog(scene));
  }
  function begin() {
    draft ??= copy(scene);
  }
  function commit() {
    if (!draft) return;
    const before = draft;
    draft = null;
    record(before);
    if (selection >= 0 && !editor.hidden) refreshFields();
  }
  function refreshFields() {
    const q = scene.items[selection];
    if (!q) return;
    for (const el of editor.querySelectorAll('[data-value]')) {
      const key = el.dataset.value;
      el.value = key === 'size' ? q.sx : q[key];
      const out = el.nextElementSibling;
      if (out) out.textContent = el.value + out.dataset.unit;
    }
  }
  function modify(i, values, final = true) {
    const orig = scene.items[i];
    if (!orig) return;
    begin();
    const k = Object.keys(values)[0];
    if (k === 'size' || (linked && ['sx', 'sy', 'sz'].includes(k))) {
      const base = draft.items[i],
        r = values[k] / base[k === 'size' ? 'sx' : k];
      values = { sx: base.sx * r, sy: base.sy * r, sz: base.sz * r };
    }
    const q = Space.place(scene, { ...orig, ...values }, i, true);
    if (q) {
      scene.items[i] = q;
      render();
    } else toast('Здесь уже стоит другой предмет');
    refreshFields();
    if (final) commit();
  }
  function change(key, value) {
    const q = scene.items[selection];
    if (!q) return;
    const patch = { [key]: value };
    if (key === 'hat' && value === 2 && q.color === q.wool) patch.wool = 6;
    modify(selection, patch);
    inspect();
  }
  function insert(q, strict = false) {
    if (!Space.hasRoom(scene, q.type)) {
      toast(q.type < 4 ? 'В этом дворе уже 300 обитателей' : 'В этом дворе уже 100 украшений');
      return -1;
    }
    const fit = Space.place(scene, q, -1, strict);
    if (!fit) return -1;
    scene.items.push(fit);
    return scene.items.length - 1;
  }
  function add(data, clone = false) {
    closeTools();
    const before = copy(scene),
      target = view.aim();
    let index = -1;
    for (let j = 0; j < (clone ? 1 : quantity); j++) {
      const q = clone
        ? { ...data, x: data.x + 60 }
        : { ...Space.convert(data), x: Math.round(target.x * 100), z: Math.round(target.z * 100) };
      const i = insert(q);
      if (i < 0) {
        toast('Нет свободного места для предмета');
        break;
      }
      index = i;
    }
    if (index === -1) return;
    render();
    record(before);
    choose(index);
  }
  function pick(j) {
    if (tab < 3) {
      const data = UI.options[tab][j];
      if (tab === 2 && $('#brushToggle')?.classList.contains('on')) {
        useBrush(data);
        return;
      }
      add(data);
      return;
    }
    const before = copy(scene);
    scene[tab === 3 ? 'weather' : 'bg'] = j;
    render();
    record(before);
    palette.querySelectorAll('[data-pick]').forEach((el, i) => el.classList.toggle('on', i === j));
  }
  function useBrush(data) {
    closeTools();
    paintType = data;
    brushMode = 'place';
    view.paint(brushMode, brushSize);
    const bar = $('#brushTools');
    bar.hidden = false;
    bar.innerHTML = `<strong>${Yard.types[data.type]}</strong><button class="on" data-paint="place">Ставить</button><button data-paint="draw">Кисть</button><button data-paint="erase">Ластик</button><input id="radius" aria-label="Радиус кисти" type="range" min="25" max="300" value="${brushSize * 100}">${btn('close', 'close', 'Готово', 'quiet')}`;
    toast('Щёлкни по снегу. Shift + клик ставит декор на предмет.');
  }
  function paint(tool, floor, hit, radius, surface) {
    if (!paintType) return;
    if (tool === 'erase') {
      scene.items = scene.items.filter(
        (q, i) => q.type < 4 || (i !== hit && Math.hypot(q.x * 0.01 - floor.x, q.z * 0.01 - floor.z) > radius)
      );
    } else {
      for (let i = 0; i < (tool === 'place' ? 1 : Math.ceil(radius * 2)); i++) {
        const theta = i * 2.4,
          r = i ? Math.random() * radius : 0,
          d = surface || floor;
        const q = {
          ...Space.convert(paintType),
          x: Math.round((d.x + r * Math.sin(theta)) * 100),
          z: Math.round((d.z + r * Math.cos(theta)) * 100),
        };
        if (surface && hit >= 0) q.lift = Math.ceil(100 * (d.y - Space.ground(scene, d.x, d.z))) + 2;
        if (tool === 'draw') {
          q.sx = q.sy = q.sz = 46 + Math.floor(Math.random() * 42);
          q.yaw = Math.round(Math.random() * 360 - 180);
        }
        if (insert(q, true) < 0 && tool === 'place') toast('Выбери свободное место');
      }
    }
    render();
  }
  function remove() {
    if (selection < 0) return;
    const before = copy(scene);
    scene.items.splice(selection, 1);
    closeTools();
    render();
    record(before);
  }
  function env(key, value) {
    begin();
    scene[key] = value;
    if (['width', 'depth', 'height'].includes(key)) {
      scene.items = copy(draft.items);
      Space.arrange(scene);
      if (scene.items.some((q, i) => scene.items.slice(i + 1).some((o) => Space.conflict(q, o)))) {
        scene = copy(draft);
        toast('Слишком тесно. Сначала убери часть предметов.');
        editor.querySelector('[data-env="' + key + '"]').value = scene[key];
      }
    }
    render(['width', 'depth'].includes(key));
  }
  function extent(i) {
    const before = copy(scene);
    [scene.width, scene.depth] = [
      [10, 8],
      [12, 9],
      [14, 10],
      [18, 14],
      [24, 18],
    ][i];
    Space.arrange(scene);
    if (scene.items.some((q, j) => scene.items.slice(j + 1).some((o) => Space.conflict(q, o)))) {
      scene = before;
      toast('Выбери двор побольше');
      return;
    }
    render(true);
    record(before);
    config(0);
  }
  function layout(i) {
    const before = copy(scene);
    scene = Space.fresh(i === 3);
    scene.name = before.name;
    if (i === 1) {
      Object.assign(scene, { landZ: 4, landX: 4, ground: 1, relief: 81, bg: 1, weather: 0 });
      insert({ ...Space.convert(UI.options[2][4]), x: 144, z: 162, yaw: 25 });
      insert({ ...Space.convert(UI.options[1][1]), x: 191, z: 32 });
    } else if (i === 2) {
      Object.assign(scene, { bg: 2, width: 18, depth: 14, weather: 2, glow: 100 });
      for (const x of [-616, 621]) insert({ ...Space.convert(UI.options[2][3]), x, z: -119 });
      for (let j = 0; j < 4; j++)
        insert({ ...Space.convert(UI.options[0][j + 2]), x: (j - 1.5) * 230, z: -178 });
    }
    render(true);
    record(before);
    closeTools();
  }
  document.addEventListener('input', (e) => {
    const el = e.target,
      d = el.dataset;
    if (d.value) {
      modify(selection, { [d.value]: +el.value }, false);
    }
    if (d.env) {
      env(d.env, +el.value);
      const o = el.nextElementSibling;
      if (o) o.textContent = el.value + o.dataset.unit;
    }
    if (el.id === 'filter' || el.id === 'search') {
      const search = el.value.toLowerCase().replaceAll('ё', 'е');
      const els = document.querySelectorAll(el.id === 'search' ? '[data-pick]' : '.objectRow');
      els.forEach((b) => (b.hidden = !b.textContent.toLowerCase().replaceAll('ё', 'е').includes(search)));
    }
    if (el.id === 'linked') linked = el.checked;
    if (el.id === 'radius') {
      brushSize = el.value * 0.01;
      view.paint(brushMode, brushSize);
    }
  });
  editor.addEventListener('change', commit);
  $('#cameraPath').onchange = (e) => view.cameraMode(+e.target.value);
  function quality() {
    const o = view.settings();
    popup(
      'Графика',
      `<label class="setting">Качество<select id="quality" aria-label="Качество"><option>Экономное</option><option>Обычное</option><option>Высокое</option></select></label>
  <label class="setting">Частота кадров<select id="fps" aria-label="Частота кадров"><option value="30">30</option><option value="60">60</option><option value="144">144</option><option value="0">Без лимита</option></select></label><p>Обитатели · ${Space.count(scene)}/300. Декор · ${scene.items.length - Space.count(scene)}/100. В кадре около ${Math.round(o.triangles / 1000)} тыс. треугольников. Экономный режим отключает тени и снижает разрешение.</p>`
    );
    $('#quality').selectedIndex = o.quality;
    $('#fps').value = o.fps;
    $('#quality').onchange = $('#fps').onchange = () =>
      view.performance($('#quality').selectedIndex, +$('#fps').value);
  }
  let paused = false;
  function pause() {
    paused = !paused;
    view.pause(paused);
    for (const el of document.querySelectorAll('[data-do=pause]')) {
      el.innerHTML = icon(paused ? 'play' : 'pause');
      el.title = paused ? 'Продолжить' : 'Пауза';
      el.setAttribute('aria-label', el.title);
    }
  }
  function photo(kind = 'png') {
    const a = document.createElement('a');
    a.download = 'snowyard.' + kind;
    a.href = view.shot(kind === 'jpg' ? 'image/jpeg' : 'image/png');
    a.click();
    if ($('#feedback')) $('#feedback').textContent = 'Картинка готова!';
  }
  function help() {
    popup(
      'Как играть',
      `<p><strong>Осмотр.</strong> Потяни фон левой кнопкой, чтобы облететь двор, правой — чтобы сдвинуть камеру. Колёсико приближает. Клавиша F возвращает общий вид.</p>
   <p><strong>Предмет.</strong> Перетаскивай его по снегу. С Alt вращай вокруг вертикальной оси. Двойной щелчок приближает. Во вкладках «Место», «Поворот» и «Размер» тяни цветные оси или ползунки. X отвечает за ширину, Y за высоту, Z за глубину.</p>
   <p><strong>Прогулка.</strong> Выбранный персонаж останавливается. Для точной расстановки открой «Место». В ссылке остаётся стартовая точка.</p>
   <p><strong>Декор.</strong> Включи кисть и выбери предмет. Shift + щелчок ставит его на другой объект. Ластик убирает декор.</p>
   <p><strong>Смотреть.</strong> Выбери обзор или слежение. Нажми на снеговика, чтобы бросить снежок. Пробел ставит прогулки на паузу.</p>
   <p><strong>Клавиши.</strong> Стрелки перемещают объект, Q и E поворачивают его. Ctrl + D создаёт копию, Delete удаляет, Ctrl + Z и Ctrl + Y отменяют и возвращают действие. Esc закрывает панель.</p>`
    );
  }
  function wake() {
    if (!watching) return;
    document.body.classList.remove('asleep');
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => {
      if (watching && !modal.open && !$('#watchBar :focus-visible')) document.body.classList.add('asleep');
    }, 3000);
  }
  function watch(on) {
    closeTools();
    watching = on;
    view.watch(on);
    document.body.classList.toggle('watching', on);
    document.body.classList.remove('asleep');
    $('#watchBar [data-do=edit] span').textContent = shared ? 'Сделать копию' : 'В редактор';
    if (on) wake();
    else resetView();
  }
  function edit() {
    if (shared) {
      newScene(scene);
      if (!shared) toast('Копия сохранена в «Моих дворах»');
    } else {
      cleanURL();
      watch(false);
    }
  }
  function popup(title, body, close = 'dismiss') {
    modal.innerHTML = `<div class="row"><h2 id="modalName">${title}</h2>${btn(close, 'close', 'Закрыть', 'quiet')}</div>${body}`;
    if (!modal.open) modal.showModal();
  }
  function gallery(full = false) {
    closeTools();
    preview();
    const keys = Object.keys(saved);
    popup(
      'Мои дворы',
      `<p>${!disk ? 'Хранилище браузера недоступно. Сохрани ссылки до закрытия страницы.' : full ? 'Все 20 мест заняты. Удали один двор и повтори сохранение.' : 'Здесь хранятся дворы из этого браузера. Все изменения сохраняются автоматически.'}</p>
      <div class="saves">${keys
        .map(
          (k) => `<div class="slot ${!shared && k === active ? 'active' : ''}" data-key="${k}">
        <button data-do="load"><img alt="" src="assets/${backgrounds[saved[k].bg]}.webp"><span></span></button>
        ${btn('rename', 'edit', 'Переименовать', 'quiet')}${btn('erase', 'trash', 'Удалить двор', 'quiet bad')}</div>`
        )
        .join('')}</div>
      ${keys.length < Yard.maxYards ? btn(shared ? 'keep' : 'new', 'plus', shared ? 'Сохранить копию' : 'Новый двор', 'primary wide', true) : ''}${keys.length < Yard.maxYards ? `<button data-do="import" type="button" class="slim wide" style="margin-top:10px">Открыть файл двора</button><input id="importFile" hidden type="file" accept=".json,application/json"><p id="fileError" role="alert"></p>` : ''}`
    );
    modal.querySelectorAll('.slot').forEach((el) => {
      el.querySelector('span').textContent = saved[el.dataset.key].name;
      try {
        const pic = localStorage.getItem(previewKey + el.dataset.key);
        if (pic?.startsWith('data:image/jpeg;base64,')) el.querySelector('img').src = pic;
      } catch {}
    });
  }
  function rename(k) {
    popup(
      'Название двора',
      `<form><input type="text" maxlength="32" aria-label="Название двора" autocomplete="off" required><div class="foot">
      <button type="button" class="secondary" data-do="gallery">Отмена</button><button type="submit" class="primary">Сохранить</button></div></form>`,
      'gallery'
    );
    const input = modal.querySelector('input');
    input.value = saved[k].name;
    input.select();
    modal.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) {
        input.focus();
        return;
      }
      saved[k].name = name;
      if (k === active && !shared) {
        scene.name = name;
        for (const v of [...past, ...future]) v.name = name;
      }
      persistGallery();
      gallery();
    };
  }
  function persistGallery() {
    try {
      localStorage.setItem(savedKey, JSON.stringify(saved));
      localStorage.setItem(currentKey, active);
    } catch {
      disk = false;
    }
  }
  function erase(k) {
    popup(
      'Удалить двор?',
      `<p id="eraseName"></p><div class="foot"><button class="secondary" data-do="gallery">Отмена</button><button class="danger" id="confirm">Удалить</button></div>`,
      'gallery'
    );
    $('#eraseName').textContent =
      '«' + saved[k].name + '» исчезнет из этого браузера. Отменить удаление нельзя.';
    $('#confirm').onclick = () => {
      delete saved[k];
      try {
        localStorage.removeItem(previewKey + k);
      } catch {}
      if (k === active) {
        active = Object.keys(saved)[0];
        if (!active) {
          active = id();
          saved[active] = Space.fresh(true);
        }
        if (!shared) openScene(saved[active]);
      }
      persistGallery();
      gallery();
    };
  }
  function downloadYard() {
    const content = JSON.stringify({ format: 'snowyard', scene: Space.pack(scene) });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    a.download = 'snowyard.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'importFile') return;
    const file = e.target.files[0];
    if (!file) return;
    const message = $('#fileError');
    try {
      if (file.size > 32768) throw Error();
      const data = JSON.parse(await file.text());
      const value =
        data.format === 'snowyard' && typeof data.scene === 'string' ? Space.unpack(data.scene) : null;
      if (!value) throw Error();
      if (message.isConnected && modal.open) newScene(value);
    } catch {
      message.textContent = 'Не удалось открыть этот файл. Выбери файл двора, скачанный через «Поделиться».';
    }
  });
  function share() {
    closeTools();
    popup(
      'Поделиться двором',
      `<p>По ссылке откроется копия двора. Твои следующие изменения останутся у тебя.</p>
      <div class="pair"><input aria-label="Ссылка на двор" readonly>${btn('link', 'link', 'Копировать', 'primary', true)}</div>
      <label class="check"><input type="checkbox"> Открыть как заставку без кнопок</label>
      <p>Если ссылка не помещается в сообщение, отправь файл. Его можно открыть в «Моих дворах».</p>
      ${btn('export', 'copy', 'Файл двора', 'secondary wide', true)}
      <div class="foot">${btn('photo', 'camera', 'Скачать PNG', 'secondary', true)}${btn('jpeg', 'camera', 'JPEG', 'secondary', true)}</div><p role="status" id="feedback"></p>`
    );
    const input = modal.querySelector('[readonly]'),
      mode = modal.querySelector('[type=checkbox]');
    function refresh() {
      input.value = entryURL + (mode.checked ? '?wallpaper=1' : '') + Space.pack(scene);
      $('#feedback').textContent = mode.checked ? 'Чтобы вернуть кнопки, пошевели мышью.' : '';
    }
    input.onfocus = () => input.select();
    mode.onchange = refresh;
    refresh();
  }
  async function copyLink() {
    const input = modal.querySelector('[readonly]'),
      msg = $('#feedback');
    input.focus();
    input.select();
    try {
      await navigator.clipboard.writeText(input.value);
      msg.textContent = 'Ссылка скопирована!';
    } catch {
      msg.textContent = document.execCommand('copy')
        ? 'Ссылка скопирована!'
        : 'Выделил ссылку. Скопируй её вручную.';
    }
  }
  function updateFull() {
    const full = !!document.fullscreenElement;
    document.querySelectorAll('[data-do=full]').forEach((el) => {
      el.innerHTML = icon(full ? 'exit' : 'full');
      el.title = full ? 'Выйти из полноэкранного режима' : 'На весь экран';
      el.setAttribute('aria-label', el.title);
      el.hidden = !document.fullscreenEnabled;
    });
  }
  const commands = {
    watch: () => watch(true),
    edit,
    gallery: () => gallery(),
    share,
    help,
    photo,
    link: copyLink,
    dismiss: () => modal.close(),
    close: closeTools,
    reset: resetView,
    undo: () => historyStep(true),
    redo: () => historyStep(false),
    delete: remove,
    flip: () => change('flip', 1 - scene.items[selection].flip),
    clone: () => add(scene.items[selection], true),
    full: async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        toast('Полный экран недоступен в этом браузере');
      }
    },
    new: () => newScene(Space.fresh(true)),
    keep: edit,
    load: (k) => {
      active = k;
      modal.close();
      cleanURL();
      openScene(saved[k]);
    },
    rename,
    erase,
  };
  const extra = {
    export: downloadYard,
    import: () => $('#importFile').click(),
    list,
    setup: () => config(0),
    pause,
    quality,
    front: () => {
      view.cameraMode(0);
      view.reset();
    },
    look: () => view.focusOn(selection),
    ground: () => modify(selection, { lift: 0 }),
    upright: () => modify(selection, { pitch: 0, roll: 0, yaw: 0 }),
    original: () => modify(selection, { sx: 100, sy: 100, sz: 100 }),
    photo: () => photo(),
    jpeg: () => photo('jpg'),
    defaults: () => {
      const before = copy(scene),
        fresh = Space.fresh();
      for (const k of [
        'wind',
        'gust',
        'powder',
        'frost',
        'weather',
        'fog',
        'sparkle',
        'glow',
        'shimmer',
        'speed',
      ])
        scene[k] = fresh[k];
      render();
      record(before);
      config(3);
    },
    more: () => ($('#quantity').textContent = quantity = Math.min(10, quantity + 1)),
    less: () => ($('#quantity').textContent = quantity = Math.max(1, quantity - 1)),
    brush: () => {
      $('#brushToggle').classList.toggle('on');
      if ($('#brushToggle').classList.contains('on')) toast('Выбери предмет для кисти');
    },
    closer: () => view.scrollZoom(0.8),
    farther: () => view.scrollZoom(1.25),
  };
  Object.assign(commands, extra);
  document.addEventListener('click', (e) => {
    if (e.target === modal) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        modal.close();
    }
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.do) commands[d.do]?.(b.closest('.slot')?.dataset.key);
    else if (d.tab !== undefined) showTab(+d.tab);
    else if (d.pick !== undefined) pick(+d.pick);
    else if (d.part !== undefined) {
      part = +d.part;
      inspect();
    } else if (d.set) change(d.set, +d.val);
    else if (d.mode) {
      mode = d.mode;
      view.select(selection, mode);
      inspect();
    } else if (d.scene !== undefined) config(+d.scene);
    else if (d.layout !== undefined) layout(+d.layout);
    else if (d.extent !== undefined) extent(+d.extent);
    else if (d.object !== undefined) {
      choose(+d.object);
      view.focusOn(+d.object);
    } else if (d.dup !== undefined) add(scene.items[+d.dup], true);
    else if (d.cut !== undefined) {
      selection = +d.cut;
      remove();
      list();
    } else if (d.paint) {
      brushMode = d.paint;
      view.paint(d.paint, brushSize);
      document.querySelectorAll('[data-paint]').forEach((x) => x.classList.toggle('on', b === x));
    }
  });
  document.addEventListener('keydown', (e) => {
    if (modal.open) return;
    if (e.key === 'Escape') {
      if (watching) {
        if (!shared) edit();
        else wake();
      } else if (selection >= 0 || tab >= 0 || !editor.hidden || paintType) closeTools();
      else resetView();
      return;
    }
    const formControl = ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName);
    if (
      (formControl && !(e.target.type === 'range' && (e.ctrlKey || e.metaKey))) ||
      (e.repeat && e.code === 'Space')
    )
      return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      pause();
      wake();
      return;
    }
    if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) extra.front();
    if (watching) {
      wake();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code)) {
      e.preventDefault();
      historyStep(e.code === 'KeyZ' && !e.shiftKey);
      return;
    }
    if (selection < 0) return;
    const q = scene.items[selection];
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') {
      e.preventDefault();
      add(q, true);
      return;
    }
    if (e.code === 'KeyQ' || e.code === 'KeyE')
      modify(selection, { yaw: q.yaw + (e.code === 'KeyQ' ? -5 : 5) });
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (dir) {
      e.preventDefault();
      modify(selection, { x: q.x + dir[0] * (e.shiftKey ? 35 : 5), z: q.z + dir[1] * (e.shiftKey ? 35 : 5) });
    }
  });
  window.addEventListener('pointermove', wake, { passive: true });
  document.addEventListener('fullscreenchange', updateFull);
  window.addEventListener('hashchange', () => {
    modal.close();
    load();
    start();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === savedKey && e.newValue) {
      try {
        const changes = JSON.parse(e.newValue);
        if (Object.values(changes).every(Space.valid)) {
          saved = changes;
          if (!shared && saved[active] && JSON.stringify(saved[active]) !== JSON.stringify(scene)) {
            closeTools();
            scene = copy(saved[active]);
            past = [];
            future = [];
            sync();
            render();
          }
        }
      } catch {}
    }
  });
  canvasEvents();
  function canvasEvents() {
    $('#canvas').addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      toast('3D временно недоступно. Двор сохранён в браузере.');
    });
    $('#canvas').addEventListener('webglcontextrestored', () => location.reload());
  }
  updateFull();
  load();
  start();
})();
