(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const { item, clamp, types, backgrounds } = Yard,
    { icon, btn } = UI;
  const stage = $('#stage'),
    world = $('#world'),
    field = $('#objects'),
    bg = $('#landscape');
  const dock = $('#dock'),
    palette = $('#palette'),
    editor = $('#editor'),
    modal = $('#modal');
  const savedKey = 'snowyard:gallery:1',
    currentKey = 'snowyard:last:1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    future = [],
    zoom = 1,
    tx = 0,
    ty = 0;
  let toastTimer,
    sleepTimer,
    draft,
    gesture,
    suppressClick = false,
    lastThrow = -1000;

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
      const entries = Object.entries(JSON.parse(localStorage.getItem(savedKey) || '{}'));
      saved = Object.fromEntries(entries.filter(([k, v]) => /^[a-z0-9-]{6,64}$/.test(k) && Yard.valid(v)));
      active = localStorage.getItem(currentKey);
    } catch {
      disk = false;
    }
    if (!Object.hasOwn(saved, active)) active = Object.keys(saved)[0];
  }
  function save() {
    if (shared) return;
    saved[active] = copy(scene);
    try {
      localStorage.setItem(savedKey, JSON.stringify(saved));
      localStorage.setItem(currentKey, active);
      disk = true;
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
    scene = copy(next);
    past = [];
    future = [];
    closeTools();
    resetView();
    render();
    sync();
    if (!external) save();
    watch(external);
  }
  function start() {
    const wall = new URLSearchParams(location.search).has('wallpaper');
    const incoming = Yard.unpack(location.hash);
    if (!active) {
      active = id();
      saved[active] = Yard.fresh();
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
  function setView(z, x, y) {
    zoom = clamp(z, 1, 2.8);
    tx = clamp(x, innerWidth * (1 - zoom), 0);
    ty = clamp(y, innerHeight * (1 - zoom), 0);
    world.style.transform = `translate(${tx}px,${ty}px) scale(${zoom})`;
    stage.classList.toggle('zoomed', zoom > 1);
    $('#resetZoom').hidden = zoom === 1;
  }
  function zoomAt(x, y, v) {
    const z = clamp(v, 1, 2.8);
    setView(z, x - ((x - tx) * z) / zoom, y - ((y - ty) * z) / zoom);
  }
  function resetView() {
    setView(1, 0, 0);
  }
  function metric() {
    const w = innerWidth,
      h = innerHeight;
    const floor = 0.553;
    const end = Math.max(floor + 0.13, Math.min(0.845, 1 - (h <= 530 ? 80 : h <= 640 ? 110 : 142) / h));
    return { w, h, x0: w * 0.036, dx: w * 0.928, y0: h * floor, dy: h * (end - floor) };
  }
  function geometry(q) {
    const { w, h, x0, y0, dx, dy } = metric();
    const [vw, vh, rate] = Art.dims[q.type];
    const scale = (Math.min(h * 0.348, w * 0.245) * (0.82 + (0.31 * q.y) / 1000) * q.size) / 100;
    const height = scale * rate,
      width = (height * vw) / vh;
    const left = x0 + (dx * q.x) / 1000,
      top = y0 + (dy * q.y) / 1000;
    return { width, height, left, top };
  }
  function layout(b, q) {
    const { width, height, left, top } = geometry(q);
    Object.assign(b.style, {
      left: left + 'px',
      top: top + 'px',
      height: height + 'px',
      width: width + 'px',
      zIndex: 1 + q.y,
    });
  }
  function drawBackground() {
    const ratio = innerWidth / innerHeight;
    const source = 'assets/' + backgrounds[scene.bg] + '.webp';
    if (bg.getAttribute('src') !== source) bg.src = source;
    const wide = Math.max(1, 1.42 / ratio);
    bg.style.width = wide * 100 + '%';
    bg.style.left = -(wide - 1) * 52 + '%';
    document.body.classList.toggle('morning', scene.bg === 1);
  }
  function render() {
    drawBackground();
    field.replaceChildren();
    scene.items.forEach((q, i) => {
      const b = document.createElement('button');
      b.className = 'piece' + (q.type === 0 ? ' snow' : '') + (selection === i ? ' selected' : '');
      b.dataset.index = i;
      b.setAttribute('aria-label', types[q.type] + ' ' + (i + 1));
      b.style.setProperty('--time', -((i * 1.73 + 0.83) % 5) + 's');
      b.innerHTML = Art.svg(q);
      layout(b, q);
      field.append(b);
    });
  }
  function pop(i) {
    const b = field.children[i];
    if (!b) return;
    b.classList.remove('arrive');
    void b.offsetWidth;
    b.classList.add('arrive');
  }
  function closeTools() {
    finishDraft();
    tab = -1;
    selection = -1;
    palette.hidden = editor.hidden = true;
    palette.replaceChildren();
    editor.replaceChildren();
    field.querySelector('.selected')?.classList.remove('selected');
    dock.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
  }
  function showTab(i) {
    const same = tab === i;
    closeTools();
    if (same) return;
    tab = i;
    dock.children[i].setAttribute('aria-expanded', 'true');
    palette.innerHTML = UI.palette(i, scene);
    palette.hidden = false;
  }
  function inspect(i, reset = true) {
    if (i < 0 || !scene.items[i]) return;
    if (reset) {
      closeTools();
      part = 0;
    }
    selection = i;
    const b = field.children[i];
    b.classList.add('selected');
    editor.classList.toggle('opposite', b.offsetLeft * zoom + tx < innerWidth / 2);
    editor.innerHTML = UI.editor(scene.items[i], part);
    editor.hidden = false;
  }
  function move(q, x, y) {
    const { x0, y0, dx, dy } = metric();
    q.x = clamp(Math.round(((x - x0) / dx) * 1000), 0, 1000);
    q.y = clamp(Math.round(((y - y0) / dy) * 1000), 0, 1000);
  }
  // Prefer empty space on the snow, taking tall objects and the camera depth into account.
  function locationFor(q) {
    const obstacles = scene.items.map(geometry);
    let best = -Infinity,
      point = [500, 620];
    for (const y of [620, 280, 840, 50, 960]) {
      for (let x = 40; x <= 960; x += 20) {
        const box = geometry({ ...q, x, y });
        if (box.left < box.width * 0.42 || box.left > innerWidth - box.width * 0.42) continue;
        const room = Math.min(
          1.35,
          ...obstacles.map((other) => {
            const dx = Math.abs(box.left - other.left) / ((box.width + other.width) * 0.41);
            const dy =
              Math.abs(box.top - box.height * 0.45 - other.top + other.height * 0.45) /
              ((box.height + other.height) * 0.48);
            return Math.max(dx, dy);
          })
        );
        const score = room - 0.00027 * Math.abs(x - 500) - 0.0002 * Math.abs(y - 620);
        if (score > best) {
          best = score;
          point = [x, y];
        }
      }
    }
    return point;
  }
  function add(data, clone = false) {
    if (scene.items.length >= Yard.maxItems) {
      toast('Во дворе уже 60 предметов. Убери один, чтобы добавить новый.');
      return;
    }
    const before = copy(scene),
      q = copy(data);
    if (clone) {
      q.x += q.x > 770 ? -147 : 147;
      q.y = clamp(q.y + 40, 0, 1000);
    } else {
      [q.x, q.y] = locationFor(q);
    }
    resetView();
    scene.items.push(q);
    record(before);
    closeTools();
    render();
    const i = scene.items.length - 1;
    inspect(i);
    pop(i);
  }
  function pick(j) {
    if (tab < 3) {
      add(UI.options[tab][j]);
      return;
    }
    const before = copy(scene);
    if (tab === 3) scene.weather = j;
    else {
      scene.bg = j;
      drawBackground();
    }
    record(before);
    palette.querySelectorAll('[data-pick]').forEach((el, i) => el.classList.toggle('on', i === j));
  }
  function change(key, value) {
    const before = copy(scene),
      q = scene.items[selection];
    q[key] = value;
    if (key === 'hat' && value === 2 && q.wool === q.color) q.wool = 6;
    record(before);
    field.children[selection].innerHTML = Art.svg(q);
    inspect(selection, false);
  }
  function remove() {
    if (selection < 0) return;
    const before = copy(scene);
    scene.items.splice(selection, 1);
    closeTools();
    record(before);
    render();
  }
  function finishDraft() {
    if (draft) {
      record(draft);
      draft = null;
    }
  }
  editor.addEventListener('input', (e) => {
    if (e.target.type !== 'range') return;
    draft ??= copy(scene);
    scene.items[selection].size = Number(e.target.value);
    editor.querySelector('output').textContent = e.target.value + '%';
    layout(field.children[selection], scene.items[selection]);
  });
  editor.addEventListener('change', finishDraft);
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
  function play(i) {
    pop(i);
    if (reduced.matches || scene.items[i].type !== 0 || performance.now() - lastThrow < 650) return;
    lastThrow = performance.now();
    const targets = scene.items.map((q, j) => (!q.type && j !== i ? j : -1)).filter((j) => j >= 0);
    const other = targets[Math.floor(Math.random() * targets.length)];
    const a = geometry(scene.items[i]),
      b = other === undefined ? a : geometry(scene.items[other]);
    const sign = Math.sign(b.left - a.left) || 1;
    const x0 = a.left + sign * a.width * 0.34,
      y0 = a.top - a.height * 0.38;
    const x1 = b.left - sign * b.width * 0.15,
      y1 = b.top - b.height * 0.26;
    const rise = Math.min(y0 * 0.73, Math.max(a.height * 0.6, Math.abs(x1 - x0) * 0.33));
    const radius = clamp(a.height * 0.045, 5, 21);
    function fly(r, frames, ms, hit) {
      const el = document.createElement('span');
      el.className = 'snowball';
      el.style.width = el.style.height = r * 2 + 'px';
      world.append(el);
      el.animate(frames, { duration: ms }).onfinish = () => {
        el.remove();
        if (hit && watching) hit();
      };
    }
    const position = (x, y, r) => 'translate(' + (x - r) + 'px,' + (y - r) + 'px)';
    const arc = Array.from({ length: 31 }, (_, k) => {
      const t = k / 30;
      return { transform: position(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * rise * t * (1 - t), radius) };
    });
    fly(radius, arc, 630, () => {
      if (other !== undefined) pop(other);
      for (let j = 0; j < 12; j++) {
        const t = (j * Math.PI) / 6,
          r = radius * (0.12 + Math.random() * 0.22);
        fly(
          r,
          [
            { transform: position(x1, y1, r) },
            {
              transform: position(x1 + radius * 5 * Math.cos(t), y1 + radius * 5 * Math.sin(t), r),
              opacity: 0,
            },
          ],
          360
        );
      }
    });
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || gesture) return;
    wake();
    suppressClick = false;
    stage.setPointerCapture(e.pointerId);
    const i = Number(e.target.closest('.piece')?.dataset.index ?? -1);
    const b = field.children[i];
    gesture = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      i,
      tx,
      ty,
      left: b?.offsetLeft,
      top: b?.offsetTop,
    };
  });
  stage.addEventListener('pointermove', (e) => {
    const a = gesture;
    if (!a || a.pointer !== e.pointerId) return;
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y;
    if (!a.moving && Math.hypot(dx, dy) < 5) return;
    if (!a.moving) {
      closeTools();
      a.moving = true;
      document.body.classList.add('grabbing');
      if (!watching && a.i >= 0) {
        a.before = copy(scene);
        field.children[a.i].classList.add('selected');
      }
    }
    if (a.before) {
      const q = scene.items[a.i];
      move(q, a.left + dx / zoom, a.top + dy / zoom);
      layout(field.children[a.i], q);
    } else setView(zoom, a.tx + dx, a.ty + dy);
  });
  function drop(e) {
    if (!gesture || gesture.pointer !== e.pointerId) return;
    const a = gesture;
    gesture = null;
    document.body.classList.remove('grabbing');
    suppressClick = true;
    if (a.moving) {
      if (a.before) {
        record(a.before);
        field.children[a.i].classList.remove('selected');
        pop(a.i);
      }
      return;
    }
    if (e.type === 'pointercancel') return;
    if (a.i < 0) {
      closeTools();
      return;
    }
    if (watching) {
      play(a.i);
      return;
    }
    inspect(a.i);
  }
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);
  stage.addEventListener('lostpointercapture', drop);
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      closeTools();
      wake();
      zoomAt(e.clientX, e.clientY, zoom * Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false }
  );
  function popup(title, body, close = 'dismiss') {
    modal.innerHTML = `<div class="row"><h2 id="modalName">${title}</h2>${btn(close, 'close', 'Закрыть', 'quiet')}</div>${body}`;
    if (!modal.open) modal.showModal();
  }
  function gallery(full = false) {
    closeTools();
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
      ${keys.length < Yard.maxYards ? btn(shared ? 'keep' : 'new', 'plus', shared ? 'Сохранить копию' : 'Новый двор', 'primary wide', true) : ''}`
    );
    modal
      .querySelectorAll('.slot')
      .forEach((el) => (el.querySelector('span').textContent = saved[el.dataset.key].name));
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
      if (k === active) {
        active = Object.keys(saved)[0];
        if (!active) {
          active = id();
          saved[active] = Yard.fresh(true);
        }
        if (!shared) openScene(saved[active]);
      }
      persistGallery();
      gallery();
    };
  }
  function help() {
    popup(
      'Как играть',
      `<p><strong>Собери двор.</strong> Выбери внизу снеговика, друга или декор. Передвигай их мышью по снегу. Вблизи они становятся крупнее.</p>
    <p><strong>Наряди снеговика.</strong> Нажми на него, выбери шапку, шарф, лицо и руки. Чтобы закончить, нажми на снег.</p>
    <p><strong>Приблизь сцену</strong> колёсиком мыши. Чтобы сдвинуть её, потяни фон. В режиме «Смотреть» кнопки исчезнут через три секунды. Нажми на снеговика, чтобы он бросил снежок.</p>
    <p><strong>Поделись</strong> ссылкой на копию двора или скачай картинку. До 20 дворов хранится в этом браузере. Если очистить данные сайта, они исчезнут.</p>
    <p><strong>С клавиатуры</strong> используй стрелки для перемещения выбранного предмета, Delete для удаления, Ctrl + Z для отмены и Esc для выхода.</p>`
    );
  }
  function share() {
    closeTools();
    popup(
      'Поделиться двором',
      `<p>По ссылке откроется копия двора. Твои следующие изменения останутся у тебя.</p>
      <div class="pair"><input aria-label="Ссылка на двор" readonly>${btn('link', 'link', 'Копировать', 'primary', true)}</div>
      <label class="check"><input type="checkbox"> Открыть как заставку без кнопок</label>
      <div class="foot">${btn('photo', 'camera', 'Скачать картинку', 'secondary wide', true)}</div><p role="status" id="feedback"></p>`
    );
    const input = modal.querySelector('[readonly]'),
      mode = modal.querySelector('[type=checkbox]');
    function refresh() {
      input.value = entryURL + (mode.checked ? '?wallpaper=1' : '') + Yard.pack(scene);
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
  async function photo() {
    const feedback = $('#feedback');
    const tell = (message) => {
      if (feedback) feedback.textContent = message;
      else toast(message);
    };
    try {
      const out = document.createElement('canvas'),
        f = Math.min(2, 3200 / Math.max(innerWidth, innerHeight));
      out.width = Math.round(innerWidth * f);
      out.height = Math.round(innerHeight * f);
      const ctx = out.getContext('2d');
      ctx.scale(f, f);
      const geom = (el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top, r.width, r.height];
      };
      const images = await Promise.all(
        [...field.children].map(async (b) => {
          const svg = b.querySelector('svg').cloneNode(true);
          const box = svg.viewBox.baseVal;
          svg.setAttribute('width', box.width * 3);
          svg.setAttribute('height', box.height * 3);
          const img = new Image();
          img.src =
            'data:image/svg+xml;charset=utf-8,' +
            encodeURIComponent(new XMLSerializer().serializeToString(svg));
          await img.decode();
          return { img, b };
        })
      );
      await bg.decode();
      ctx.drawImage(bg, ...geom(bg));
      images.sort((a, b) => a.b.style.zIndex - b.b.style.zIndex);
      for (const { img, b } of images) {
        const [x, y, w, h] = geom(b);
        ctx.save();
        ctx.translate(x + w * 0.53, y + h * 0.922);
        ctx.scale(w * 0.56, h * 0.088);
        const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        shadow.addColorStop(0, '#2a4295b0');
        shadow.addColorStop(1, '#4762b600');
        ctx.fillStyle = shadow;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
        ctx.drawImage(img, x, y, w, h);
      }
      ctx.drawImage(canvas, 0, 0, innerWidth, innerHeight);
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'snowyard.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      tell('Картинка готова!');
    } catch {
      tell('Не удалось создать картинку. Открой сайт через GitHub Pages и попробуй ещё раз.');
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
    new: () => newScene(Yard.fresh(true)),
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
      inspect(selection, false);
    } else if (d.set) change(d.set, +d.val);
    else if (d.index !== undefined && (!suppressClick || e.detail === 0)) {
      if (watching) play(+d.index);
      else inspect(+d.index);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (modal.open) return;
    if (e.key === 'Escape') {
      if (watching) {
        if (!shared) edit();
        else wake();
      } else if (selection >= 0 || tab >= 0) closeTools();
      else resetView();
      return;
    }
    if (watching) {
      wake();
      return;
    }
    if (e.target.tagName === 'INPUT') return;
    if ((e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code)) {
      e.preventDefault();
      historyStep(e.code === 'KeyZ' && !e.shiftKey);
      return;
    }
    if (selection < 0) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove();
      return;
    }
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (dir) {
      e.preventDefault();
      const q = scene.items[selection],
        before = copy(scene);
      q.x = clamp(q.x + dir[0] * (e.shiftKey ? 40 : 8), 0, 1000);
      q.y = clamp(q.y + dir[1] * (e.shiftKey ? 65 : 15), 0, 1000);
      layout(field.children[selection], q);
      record(before);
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
        if (Object.values(changes).every(Yard.valid)) {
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
  const canvas = $('#flakes'),
    brush = canvas.getContext('2d');
  const particles = Array.from({ length: 470 }, () => ({
    x: Math.random(),
    y: Math.random(),
    s: Math.random(),
    a: Math.random() * 6.28,
  }));
  let then = 0;
  function snow(now) {
    requestAnimationFrame(snow);
    if (now - then < 1000 / 40) return;
    const dt = Math.min(0.06, (now - then) / 1000);
    then = now;
    const { width: w, height: h } = canvas;
    brush.clearRect(0, 0, w, h);
    const mode = scene.weather,
      count = Math.min(
        particles.length,
        Math.round([0, 105, 260, 440][mode] * Math.min(1.6, Math.sqrt((w * h) / 1000000)))
      );
    if (!count) return;
    brush.fillStyle = '#fff';
    for (let i = 0; i < count; i++) {
      const p = particles[i],
        r = 1 + p.s ** 3 * 3;
      if (!reduced.matches) {
        p.x = (1 + p.x + (((mode === 3 ? 153 : 6) + Math.sin(p.a + now * 0.001) * 12) * dt * r) / w) % 1;
        p.y = (p.y + (dt * (mode === 3 ? 43 : 18) * r) / h) % 1;
      }
      brush.globalAlpha = 0.38 + p.s * 0.47;
      brush.beginPath();
      brush.ellipse(p.x * w, p.y * h, r * (mode === 3 ? 2.45 : 1), r, 0.34, 0, Math.PI * 2);
      brush.fill();
    }
  }
  function resize() {
    resetView();
    drawBackground();
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    scene.items.forEach((q, i) => layout(field.children[i], q));
  }
  window.addEventListener('resize', resize);
  updateFull();
  load();
  start();
  resize();
  requestAnimationFrame(snow);
})();
