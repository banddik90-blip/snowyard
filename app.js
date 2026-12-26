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
  let wallLocked = false;
  let toastTimer,
    sleepTimer,
    draft,
    wardrobe = null,
    snapping = false,
    startSize = 100;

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
  let protectedEntries = {},
    gallerySnapshot = null,
    readOnly = false;
  function readGallery(text) {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Повреждена галерея');
    const usable = [],
      retained = [];
    for (const [k, source] of Object.entries(data)) {
      let value;
      try {
        value = Studio.upgrade(source);
      } catch {
        // One unreadable entry must not hide the rest of the gallery.
        value = null;
      }
      if (/^[a-z0-9-]{6,64}$/.test(k) && value) usable.push([k, value]);
      else retained.push([k, source]);
    }
    protectedEntries = Object.fromEntries(retained);
    saved = Object.fromEntries(usable);
  }
  function load() {
    try {
      const raw = localStorage.getItem(savedKey);
      readGallery(raw ?? localStorage.getItem('snowyard:gallery:1') ?? '{}');
      gallerySnapshot = raw;
      active = localStorage.getItem(raw === null ? 'snowyard:last:1' : currentKey);
      disk = true;
      readOnly = false;
    } catch {
      // Keep the original value untouched, even when the editor creates its initial scene.
      readOnly = true;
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
    if (!persistGallery()) return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(preview, 950);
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
  function replaceScene(next) {
    view.cancelGesture();
    draft = null;
    closeTools();
    scene = Space.arrange(copy(next));
    past = [];
    future = [];
    render(true);
    sync();
  }
  function openScene(next, external = false, persist = true) {
    shared = external;
    grid(false);
    replaceScene(next);
    if (!external && persist) save();
    watch(external);
  }
  function start() {
    const wall = new URLSearchParams(location.search).has('wallpaper');
    const incoming = Studio.unpack(location.hash);
    if (!active) {
      active = id();
      saved[active] = Studio.fresh();
    }
    // Opening a partly readable gallery must not rewrite the source on startup.
    openScene(incoming || saved[active], !!incoming, !Object.keys(protectedEntries).length);
    if (location.hash && !incoming) toast('Ссылка повреждена. Открыт твой двор.');
    wallLocked = wall;
    if (wall) {
      watch(true);
      document.body.classList.add('asleep');
    }
    if (!disk) toast('Галерея недоступна. Сохрани двор через «Поделиться».');
    else if (Object.keys(protectedEntries).length)
      toast('Часть дворов не открылась. Исходные данные сохранены.');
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
    if (!shared) preview();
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
    camera: (mode) => {
      $('#cameraPath').value = mode;
      $('#hero').hidden = mode !== 3;
    },
    stats: setMeter,
    bait: (on) => $('[data-do=bait]').setAttribute('aria-pressed', on),
    choose,
    inspect,
    modify,
    begin,
    commit,
    paint,
  });
  function render(reset = false) {
    view.update(scene, reset);
    $('#frost').style.opacity = scene.frost / 100;
    $('#total').textContent = scene.items.length;
    $('#yardName').textContent = scene.name === 'Мой дворик' ? 'Снежный двор' : scene.name;
  }
  function resetView() {
    grid(false);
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
      tools.innerHTML = `<input type="search" id="search" placeholder="Поиск" aria-label="Поиск в каталоге"><select id="startSize" aria-label="Размер до добавления">${[50, 75, 100, 125, 150, 175, 200].map((n) => `<option value="${n}" ${n === startSize ? 'selected' : ''}>${n}%</option>`).join('')}</select>${i === 0 ? `<select id="group" aria-label="Коллекция"><option value="-1">Все образы</option>${UI.groups.map((n, j) => `<option value="${j}">${n}</option>`).join('')}</select>` : ''}<button data-do="less" aria-label="Меньше">−</button><span id="quantity">${quantity}</span><button data-do="more" aria-label="Больше">+</button><button data-do="list">Во дворе</button>${i === 2 ? '<button data-do="brush" id="brushToggle">Кисть</button>' : ''}`;
      palette.prepend(tools);
      palette
        .querySelector('.strip')
        .insertAdjacentHTML('beforeend', '<span id="nothing" hidden>Ничего не найдено</span>');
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
    editor.innerHTML = Panels.inspector(
      scene,
      scene.items[selection],
      mode,
      part,
      linked,
      view.trait(selection),
      !!wardrobe
    );
    if ($('#residentName')) $('#residentName').value = scene.items[selection].label;
    if (snapping)
      editor.querySelectorAll('input[data-value=x],input[data-value=z]').forEach((n) => (n.step = 25));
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
  function modify(i, values, final = true, keepShape = linked) {
    const orig = scene.items[i];
    if (!orig) return;
    begin();
    snap(values);
    const axes = ['sx', 'sy', 'sz'];
    if ('size' in values || (keepShape && axes.some((k) => k in values))) {
      const base = draft.items[i];
      // A 3D handle sends all three values, including the two unchanged axes.
      const factors = axes.map((k) => (values[k] ?? base[k]) / base[k]);
      const requested =
        'size' in values
          ? values.size / base.sx
          : factors.reduce((a, b) => (Math.abs(b - 1) > Math.abs(a - 1) ? b : a));
      const ratio = Yard.clamp(
        requested,
        Math.max(...axes.map((k) => Space.properties[k][0] / base[k])),
        Math.min(...axes.map((k) => Space.properties[k][1] / base[k]))
      );
      values = { sx: base.sx * ratio, sy: base.sy * ratio, sz: base.sz * ratio };
    }
    const proposal = { ...orig, ...values };
    if (snapping && ('x' in values || 'z' in values)) {
      const fitted = Space.fit(scene, proposal);
      for (const axis of ['x', 'z']) if (axis in values) proposal[axis] = Math.trunc(fitted[axis] / 25) * 25;
    }
    const q = Space.place(scene, proposal, i, true);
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
    if (q.type === 3 && scene.items.filter((v) => v.type === 3).length >= 40) {
      toast('Во дворе уже 40 снегирей');
      return -1;
    }
    if (!Space.hasRoom(scene, q.type)) {
      toast(Space.isResident(q.type) ? 'В этом дворе уже 300 обитателей' : 'В этом дворе уже 100 украшений');
      return -1;
    }
    const fit = Space.place(scene, q, -1, strict, snapping ? 25 : 1);
    if (!fit) {
      if (!strict) toast('Нет свободного места для предмета');
      return -1;
    }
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
        : { ...Studio.convert(data), x: Math.round(target.x * 100), z: Math.round(target.z * 100) };
      if (clone) delete q.follow;
      const i = insert(q);
      if (i < 0) {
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
      const data = { ...UI.options[tab][j], size: startSize };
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
    bar.innerHTML = `<strong>${Space.types[data.type]}</strong><button class="on" data-paint="place">Ставить</button><button data-paint="draw">Кисть</button><button data-paint="erase">Ластик</button><input id="radius" aria-label="Радиус кисти" type="range" min="25" max="300" value="${brushSize * 100}">${btn('close', 'close', 'Готово', 'quiet')}`;
    toast('Щёлкни по снегу. Shift + клик ставит декор на предмет.');
  }
  function paint(tool, floor, hit, radius, surface) {
    if (!paintType) return;
    if (tool === 'erase') {
      scene.items = scene.items.filter(
        (q, i) =>
          Space.isResident(q.type) ||
          (i !== hit && Math.hypot(q.x * 0.01 - floor.x, q.z * 0.01 - floor.z) > radius)
      );
    } else {
      for (let i = 0; i < (tool === 'place' ? 1 : Math.ceil(radius * 2)); i++) {
        const theta = i * 2.4,
          r = i ? Math.random() * radius : 0,
          d = surface || floor;
        const q = {
          ...Studio.convert(paintType),
          x: Math.round((d.x + r * Math.sin(theta)) * 100),
          z: Math.round((d.z + r * Math.cos(theta)) * 100),
        };
        if (surface && hit >= 0) q.lift = Math.ceil(100 * (d.y - Space.ground(scene, d.x, d.z))) + 2;
        if (tool === 'draw') {
          q.sx = q.sy = q.sz = Math.round(paintType.size * (0.46 + Math.random() * 0.42));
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
    // A changed profile changes available headroom as well as contact height.
    if (['width', 'depth', 'height', 'landX', 'landZ', 'relief'].includes(key)) {
      scene.items = copy(draft.items);
      Space.arrange(scene);
      if (scene.items.some((q, i) => scene.items.slice(i + 1).some((o) => Space.conflict(q, o, scene)))) {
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
    if (scene.items.some((q, j) => scene.items.slice(j + 1).some((o) => Space.conflict(q, o, scene)))) {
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
    scene = Studio.fresh(i === 3);
    scene.name = before.name;
    if (i === 1) {
      Object.assign(scene, { landZ: 4, landX: 4, ground: 1, relief: 81, bg: 1, weather: 0 });
      insert({ ...Studio.convert(UI.options[2][4]), x: 144, z: 162, yaw: 25 });
      insert({ ...Studio.convert(UI.options[1][1]), x: 191, z: 32 });
    } else if (i === 2) {
      Object.assign(scene, { bg: 2, width: 18, depth: 14, weather: 2, glow: 100 });
      for (const x of [-616, 621]) insert({ ...Studio.convert(UI.options[2][3]), x, z: -119 });
      for (let j = 0; j < 4; j++)
        insert({ ...Studio.convert(UI.options[0][j + 2]), x: (j - 1.5) * 230, z: -178 });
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
    if (el.id === 'residentName' && selection >= 0) {
      begin();
      const label = Studio.cleanLabel(el.value);
      if (el.value !== label) el.value = label;
      scene.items[selection].label = label;
    }
    if (el.id === 'startSize') startSize = +el.value;
    if (el.id === 'search' || el.id === 'group') catalogFilters();
    if (el.id === 'filter' || el.id === 'kind') {
      const key = $('#filter').value.toLowerCase().replaceAll('ё', 'е'),
        kind = $('#kind').value;
      let n = 0;
      editor.querySelectorAll('.objectRow').forEach((b) => {
        b.hidden =
          (kind !== '' && kind !== b.dataset.kind) ||
          !(b.dataset.name + ' ' + b.textContent).toLowerCase().replaceAll('ё', 'е').includes(key);
        if (!b.hidden) n++;
      });
      const remove = editor.querySelector('[data-do=removeGroup]');
      remove.disabled = kind === '' || !n;
      remove.title = remove.disabled ? 'Выбери вид' : 'Убрать выделенный вид из результатов поиска · ' + n;
    }
    if (el.id === 'linked') linked = el.checked;
    if (el.id === 'radius') {
      brushSize = el.value * 0.01;
      view.paint(brushMode, brushSize);
    }
  });
  editor.addEventListener('change', commit);
  function selectCamera(mode, id = -1) {
    view.cameraMode(mode, id);
    if (shared) return;
    const before = copy(scene);
    for (const item of scene.items) delete item.follow;
    if (mode === 3 && Space.isResident(scene.items[id]?.type)) scene.items[id].follow = true;
    record(before);
  }
  $('#cameraPath').onchange = () => selectCamera(+$('#cameraPath').value, +$('#hero').value);
  $('#hero').onchange = $('#cameraPath').onchange;
  function quality() {
    const o = view.settings();
    popup(
      'Графика',
      `<label class="setting">Качество<select id="quality" aria-label="Качество"><option>Экономное</option><option>Обычное</option><option>Высокое</option></select></label>
  <label class="setting">Частота кадров<select id="fps" aria-label="Частота кадров"><option value="30">30</option><option value="60">60</option><option value="144">144</option><option value="0">Без лимита</option></select></label><p>Обитатели · ${Space.count(scene)}/300. Декор · ${scene.items.length - Space.count(scene)}/100. В кадре около ${Math.round(o.triangles / 1000)} тыс. треугольников. Экономный режим отключает тени и снижает разрешение.</p><label class="check"><input type="checkbox" id="showMeter"> Показывать FPS, объём загруженных ресурсов и нагрузку</label><button data-do="safe" class="slim wide">Перезапустить в экономном режиме</button>`
    );
    $('#showMeter').checked = !$('#meter').hidden;
    $('#showMeter').onchange = (e) => ($('#meter').hidden = !e.target.checked);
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

  function grid(on, reset = false) {
    snapping = on;
    view.overhead(on);
    if (!on && reset) view.reset();
  }
  function views() {
    const slots = scene.shots
      .map(
        (v, i) => `<div class="bookmark"><b>Ракурс ${i + 1}</b>
      <button class="slim" data-recall="${i}" ${v ? '' : 'disabled'}>Показать</button>
      ${watching ? '' : `<button class="slim" data-capture="${i}">${v ? 'Заменить' : 'Запомнить'}</button>`}</div>`
      )
      .join('');
    popup(
      'Ракурсы',
      slots +
        (watching
          ? '<p>Запомнить новый вид можно в редакторе.</p>'
          : `<p>Запомни положение камеры, чтобы вернуться к нему в любой момент. Ракурсы сохраняются и в ссылке.</p>
    <button class="secondary wide" data-do="overhead">${snapping ? 'Выключить сетку' : 'Вид сверху · сетка 25 см'}</button>`)
    );
  }
  function setMeter(fps, triangles) {
    const bytes = performance.getEntriesByType('resource').reduce((n, r) => n + r.decodedBodySize, 0);
    $('#meter').textContent =
      fps +
      ' FPS · ' +
      (bytes / 1048576).toFixed(1) +
      ' МБ · ' +
      Math.round(triangles / 1000) +
      ' тыс. треуг.';
  }
  function recovery() {
    const url = new URL(location.href);
    url.searchParams.set('safe', '1');
    if (!shared && !disk) url.hash = Studio.pack(scene);
    location.assign(url.href);
  }
  function residentList() {
    const el = $('#hero');
    el.replaceChildren();
    scene.items.forEach((q, i) => {
      if (Space.isResident(q.type)) el.add(new Option((q.label || Space.types[q.type]) + ' · ' + (i + 1), i));
    });
    $('#cameraPath').options[3].disabled = !el.length;
    $('[data-do=nextKind]').disabled = !el.length;
  }
  function catalogFilters() {
    const search = $('#search').value.toLowerCase().replaceAll('ё', 'е');
    const group = +($('#group')?.value ?? -1);
    let count = 0;
    palette.querySelectorAll('[data-pick]').forEach((b) => {
      const matches = group === -1 || Math.floor(+b.dataset.pick / 6) === group;
      b.hidden =
        !matches || !b.getAttribute('aria-label').toLowerCase().replaceAll('ё', 'е').includes(search);
      if (!b.hidden) count++;
    });
    $('#nothing').hidden = count > 0;
    palette.querySelector('.strip').scrollLeft = 0;
  }
  function snap(values) {
    if (!snapping) return values;
    for (const axis of ['x', 'z']) if (axis in values) values[axis] = Math.round(values[axis] / 25) * 25;
    return values;
  }

  async function postcard(url, name) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const w = (canvas.width = 1920),
      h = (canvas.height = Math.round((w * image.height) / image.width));
    const c = canvas.getContext('2d');
    c.fillStyle = '#fffbef';
    c.fillRect(0, 0, w, h);
    const margin = 32,
      lower = Math.min(152, h * 0.18);
    const width = w - 2 * margin,
      height = h - lower - margin;
    const ratio = Math.max(width / image.width, height / image.height);
    const sx = width / ratio,
      sy = height / ratio;
    c.drawImage(
      image,
      (image.width - sx) / 2,
      (image.height - sy) / 2,
      sx,
      sy,
      margin,
      margin,
      width,
      height
    );
    c.strokeStyle = '#bc8b42';
    c.lineWidth = 2;
    c.strokeRect(17, 17, w - 34, h - 34);
    c.save();
    c.translate(w / 2, h - lower * 0.54);
    c.fillStyle = '#193a59';
    c.font = 'italic 600 ' + Math.round(lower * 0.43) + 'px Georgia, serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText(name, 0, 0, w * 0.72);
    c.strokeStyle = '#b17736';
    c.lineWidth = 3;
    for (const x of [-w * 0.423, w * 0.423]) {
      c.save();
      c.translate(x, 0);
      for (let j = 0; j < 6; j++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, lower * 0.24);
        c.moveTo(-10, lower * 0.21);
        c.lineTo(0, lower * 0.14);
        c.lineTo(10, lower * 0.21);
        c.stroke();
      }
      c.restore();
    }
    c.restore();
    return canvas.toDataURL('image/png');
  }

  async function photo(kind = 'png') {
    const a = document.createElement('a');
    a.download = kind === 'card' ? 'snowyard-card.png' : 'snowyard.' + kind;
    a.href = view.shot(kind === 'jpg' ? 'image/jpeg' : 'image/png');
    if (kind === 'card') a.href = await postcard(a.href, scene.name);
    a.click();
    if ($('#feedback')) $('#feedback').textContent = 'Картинка готова!';
  }
  function help() {
    popup(
      'Как играть',
      `<p><strong>Осмотр.</strong> Потяни фон левой кнопкой, чтобы облететь двор, правой — чтобы сдвинуть камеру. Колёсико приближает. Клавиша F возвращает общий вид.</p>
   <p><strong>Предмет.</strong> Перетаскивай его по снегу. С Alt вращай вокруг вертикальной оси. Двойной щелчок приближает. Во вкладках «Место», «Поворот» и «Размер» тяни цветные оси или ползунки. X отвечает за ширину, Y за высоту, Z за глубину.</p>
   <p><strong>Прогулка.</strong> Выбранный персонаж останавливается. Для точной расстановки открой «Место» или включи сетку справа. Там же можно запомнить три положения камеры. В ссылке остаётся стартовая точка.</p>
   <p><strong>Декор.</strong> Включи кисть и выбери предмет. Shift + щелчок ставит его на другой объект. Ластик убирает декор.</p>
   <p><strong>Смотреть.</strong> Выбери обзор или слежение. Стрелка меняет вид героя. Нажми на снеговика, чтобы бросить снежок. Чтобы собрать компанию, нажми на морковку и выбери место на снегу. Пробел ставит прогулки на паузу.</p>
   <p><strong>Клавиши.</strong> Стрелки перемещают объект, Q и E поворачивают его. Ctrl + D создаёт копию, Delete удаляет, Ctrl + Z и Ctrl + Y отменяют и возвращают действие. Esc закрывает панель.</p>`
    );
  }
  function wake() {
    if (!watching || wallLocked) return;
    document.body.classList.remove('asleep');
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => {
      if (watching && !modal.open && !$('#watchBar :focus-visible')) document.body.classList.add('asleep');
    }, 3000);
  }
  function watch(on) {
    closeTools();
    watching = on;
    if (!on) wallLocked = false;
    view.watch(on);
    if (on) {
      residentList();
      const id = scene.items.findIndex((q) => q.follow);
      if (id >= 0) {
        $('#hero').value = id;
        view.cameraMode(3, id);
      }
    }
    document.body.classList.toggle('watching', on);
    document.body.classList.remove('asleep');
    $('#watchBar [data-do=edit] span').textContent = shared ? 'Сделать копию' : 'В редактор';
    if (on) wake();
    else resetView();
  }
  function edit() {
    if (shared) {
      newScene(scene);
      if (!shared && disk) toast('Копия сохранена в «Моих дворах»');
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
        ${btn('duplicate', 'copy', 'Копия двора', 'quiet')}${btn('rename', 'edit', 'Переименовать', 'quiet')}${btn('erase', 'trash', 'Удалить двор', 'quiet bad')}</div>`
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
      if (k === active && !shared) applyName(name);
      persistGallery();
      gallery();
    };
  }
  function applyName(name) {
    scene.name = name;
    $('#yardName').textContent = name === 'Мой дворик' ? 'Снежный двор' : name;
    if (draft) draft.name = name;
    for (const v of [...past, ...future]) v.name = name;
  }
  function persistGallery() {
    if (!readOnly) {
      try {
        // A failed save or a delayed storage event can leave this tab behind.
        if (localStorage.getItem(savedKey) !== gallerySnapshot) {
          disk = false;
          readOnly = true;
          toast('Галерея изменилась в другой вкладке. Сохрани этот двор через «Поделиться».');
          return false;
        }
        const text = JSON.stringify({ ...protectedEntries, ...saved });
        localStorage.setItem(savedKey, text);
        gallerySnapshot = text;
        localStorage.setItem(currentKey, active);
        disk = true;
        return true;
      } catch {
        disk = false;
      }
    }
    toast('Браузер не сохранил двор. Скопируй ссылку через «Поделиться».');
    return false;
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
        if (!readOnly) localStorage.removeItem(previewKey + k);
      } catch {}
      if (k === active) {
        active = Object.keys(saved)[0];
        if (!active) {
          active = id();
          saved[active] = Studio.fresh(true);
        }
        if (!shared) openScene(saved[active]);
      }
      persistGallery();
      gallery();
    };
  }
  function downloadYard() {
    const content = JSON.stringify({ format: 'snowyard', scene: Studio.pack(scene) });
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
      if (file.size > 162000) throw Error();
      const data = JSON.parse(await file.text());
      const value =
        data.format === 'snowyard' && typeof data.scene === 'string' ? Studio.unpack(data.scene) : null;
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
      <p id="cameraNote" hidden></p>
      <div class="pair"><input aria-label="Ссылка на двор" readonly>${btn('link', 'link', 'Копировать', 'primary', true)}</div>
      <label class="check"><input type="checkbox"> Открыть как заставку без кнопок</label>
      <p>Если ссылка не помещается в сообщение, отправь файл. Его можно открыть в «Моих дворах».</p>
      ${btn('export', 'copy', 'Файл двора', 'secondary wide', true)}
      <div class="foot">${btn('photo', 'camera', 'Скачать PNG', 'secondary', true)}${btn('jpeg', 'camera', 'JPEG', 'secondary', true)}</div><button class="secondary wide card" data-do="card">Открытка с названием · PNG</button><p role="status" id="feedback"></p>`
    );
    const followed = scene.items.find((q) => q.follow);
    if (followed) {
      $('#cameraNote').hidden = false;
      $('#cameraNote').textContent =
        'Камера будет следить за героем «' +
        (followed.label || Space.types[followed.type]) +
        '». Для обзора всего двора выбери свободную камеру в режиме просмотра.';
    }
    const input = modal.querySelector('[readonly]'),
      mode = modal.querySelector('[type=checkbox]');
    function refresh() {
      input.value = entryURL + (mode.checked ? '?wallpaper=1' : '') + Studio.pack(scene);
      $('#feedback').textContent = mode.checked ? 'Чтобы вернуть кнопки, щёлкни по фону.' : '';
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
    new: () => newScene(Studio.fresh(true)),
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
    removeGroup: () => {
      if (!$('#kind')?.value) return;
      const before = copy(scene);
      const ids = new Set(
        [...editor.querySelectorAll('.objectRow:not([hidden]) [data-object]')].map((b) => +b.dataset.object)
      );
      scene.items = scene.items.filter((q, i) => !ids.has(i));
      render();
      record(before);
      list();
      toast('Убрано · ' + ids.size + '. Вернуть — Ctrl + Z');
    },
    nextKind: () => {
      const i = +$('#hero').value;
      const kinds = [...new Set(scene.items.map((q) => q.type).filter(Space.isResident))].sort(
        (a, b) => a - b
      );
      if (!kinds.length) return;
      const next = kinds[(kinds.indexOf(scene.items[i]?.type) + 1) % kinds.length];
      const id = scene.items.findIndex((q) => q.type === next);
      $('#hero').value = id;
      selectCamera(3, id);
      toast(Space.types[next]);
    },
    views,
    safe: recovery,
    copyDress: () => {
      wardrobe = Studio.outfit(scene.items[selection]);
      inspect();
      toast('Наряд скопирован. Выбери другого снеговика.');
    },
    pasteDress: () => {
      if (wardrobe) {
        modify(selection, { ...wardrobe });
        inspect();
      }
    },
    duplicate: (k) => newScene(saved[k]),
    overhead: () => {
      modal.close();
      grid(!snapping, true);
      if (snapping) toast('Шаг сетки 25 см. Общий вид отключит сетку.');
    },
    card: () => photo('card'),
    bait: () => {
      if (view.bait()) toast('Щёлкни по снегу, чтобы положить морковку');
    },
    export: downloadYard,
    import: () => $('#importFile').click(),
    list,
    setup: () => config(0),
    pause,
    quality,
    front: () => {
      if (watching) selectCamera(0);
      else view.cameraMode(0);
      resetView();
    },
    look: () => view.focusOn(selection),
    ground: () => modify(selection, { lift: 0 }),
    upright: () => modify(selection, { pitch: 0, roll: 0, yaw: 0 }),
    original: () => modify(selection, { sx: 100, sy: 100, sz: 100 }, true, false),
    photo: () => photo(),
    jpeg: () => photo('jpg'),
    defaults: () => {
      const before = copy(scene),
        fresh = Studio.fresh();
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
        'twinkle',
        'rays',
        'cycle',
        'social',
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
    if (d.recall !== undefined) {
      modal.close();
      grid(false);
      view.recall(scene.shots[+d.recall]);
      return;
    }
    if (d.capture !== undefined && !watching) {
      const before = copy(scene);
      scene.shots[+d.capture] = view.remember();
      record(before);
      modal.close();
      toast('Ракурс сохранён');
      return;
    }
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
      modify(selection, {
        x: q.x + dir[0] * (snapping ? (e.shiftKey ? 100 : 25) : e.shiftKey ? 35 : 5),
        z: q.z + dir[1] * (snapping ? (e.shiftKey ? 100 : 25) : e.shiftKey ? 35 : 5),
      });
    }
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (wallLocked) {
        wallLocked = false;
        wake();
        e.stopPropagation();
      }
    },
    true
  );
  window.addEventListener('pointermove', wake, { passive: true });
  document.addEventListener('fullscreenchange', updateFull);
  window.addEventListener('hashchange', () => {
    modal.close();
    if (disk) load();
    start();
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== savedKey || !disk) return;
    const previous = saved[active];
    try {
      // Later writes can arrive while a background tab is rendering. Use the latest snapshot.
      const raw = localStorage.getItem(savedKey);
      readGallery(raw ?? '{}');
      gallerySnapshot = raw;
    } catch {
      disk = false;
      readOnly = true;
      toast('Не удалось прочитать галерею. Сохрани двор через «Поделиться».');
      return;
    }
    const removed = !Object.hasOwn(saved, active);
    if (removed) active = Object.keys(saved)[0];
    if (!active) {
      active = id();
      saved[active] = Studio.fresh(true);
    }
    if (!shared) {
      const updated = saved[active];
      // Compare saved versions, since scene may contain an uncommitted gesture or name.
      if (removed || JSON.stringify({ ...previous, name: updated.name }) !== JSON.stringify(updated)) {
        replaceScene(updated);
        if (watching) watch(true);
        if (removed) toast('Двор удалён в другой вкладке. Открыта другая работа.');
      } else if (previous.name !== updated.name) applyName(updated.name);
    }
    if (modal.open && modal.querySelector('.saves, #eraseName, form')) gallery();
  });
  canvasEvents();
  function canvasEvents() {
    $('#canvas').addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      popup(
        '3D временно недоступно',
        '<p>Попробуй снизить нагрузку на видеокарту.</p><button class="primary wide" data-do="safe">Перезапустить в экономном режиме</button>'
      );
    });
    $('#canvas').addEventListener('webglcontextrestored', () => location.reload());
  }
  updateFull();
  load();
  start();
})();
