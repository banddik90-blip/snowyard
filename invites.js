// The note lives in the URL fragment. It is not sent to Pages or included in the yard format.
export function readNote(hash) {
  const pos = hash.indexOf('~');
  if (pos === -1) return { sceneHash: hash, text: '' };
  const base = hash.slice(0, pos);
  try {
    const raw = hash.slice(pos + 1);
    if (raw.length > 1500) throw Error();
    const text = decodeURIComponent(raw)
      .replace(/[\x00-\x1f]/g, ' ')
      .slice(0, 100);
    return { sceneHash: base === '#' ? '' : base, text };
  } catch {
    return { sceneHash: base === '#' ? '' : base, text: '' };
  }
}

function clipboardText(text, html) {
  if (!html) return navigator.clipboard.writeText(text);
  return navigator.clipboard.write([
    new ClipboardItem({
      'text/plain': new Blob([text], { type: 'text/plain' }),
      'text/html': new Blob([html], { type: 'text/html' }),
    }),
  ]);
}

// Single landscape page with one JPEG and a standard clickable URI annotation.
// Use byte offsets (including the binary image) for the cross-reference table.
function pdf(image, url) {
  const parts = [],
    offsets = [0];
  const enc = new TextEncoder();
  let length = 0;
  function append(value) {
    const bytes = typeof value === 'string' ? enc.encode(value) : value;
    parts.push(bytes);
    length += bytes.length;
  }
  function object(content, data) {
    const id = offsets.length;
    offsets.push(length);
    append(id + ' 0 obj\n<< ' + content);
    if (data) {
      append(' /Length ' + data.length + ' >>\nstream\n');
      append(data);
      append('\nendstream');
    } else append(' >>');
    append('\nendobj\n');
  }
  const hex = Array.from(enc.encode(url), (byte) => byte.toString(16).padStart(2, '0')).join('');
  append('%PDF-1.5\n%âãÏÓ\n');
  object('/Type /Catalog /Pages 2 0 R');
  object('/Type /Pages /Count 1 /Kids [3 0 R]');
  object(
    '/Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Resources << /XObject << /Invite 4 0 R >> >> /Contents 5 0 R /Annots [6 0 R]'
  );
  object(
    '/Type /XObject /Subtype /Image /Width 1920 /Height 1080 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',
    image
  );
  object('', enc.encode('q 960 0 0 540 0 0 cm /Invite Do Q'));
  object(
    '/Type /Annot /Subtype /Link /Rect [0 0 960 540] /Border [0 0 0] /A << /S /URI /URI <' + hex + '> >>'
  );
  const start = length;
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const n of offsets.slice(1)) append(String(n).padStart(10, '0') + ' 00000 n \n');
  append('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}

async function makeInvitation(src, name, note, url) {
  const image = new Image();
  image.src = src;
  await Promise.all([image.decode(), document.fonts.ready]);
  const out = document.createElement('canvas');
  out.width = 1920;
  out.height = 1080;
  const c = out.getContext('2d');
  const ratio = Math.max(out.width / image.width, out.height / image.height);
  const w = image.width * ratio,
    h = image.height * ratio;
  c.drawImage(image, (1920 - w) / 2, (1080 - h) / 2, w, h);
  const fade = c.createLinearGradient(0, 0, 1240, 0);
  fade.addColorStop(0, '#0c2157f7');
  fade.addColorStop(0.51, '#163574df');
  fade.addColorStop(1, '#15377a00');
  c.fillStyle = fade;
  c.fillRect(0, 0, 1920, 1080);
  c.strokeStyle = '#ffedb2c4';
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(32, 32, 1856, 1016, 42);
  c.stroke();
  function text(str, size, x, y, color = '#fff', weight = 850, max = 795) {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px Nunito, sans-serif';
    c.fillText(str, x, y, max);
  }
  text('✦   ПРИГЛАШЕНИЕ   ✦', 32, 125, 162, '#ffe193');
  text('Снежный', 155, 112, 352, '#ffffff', 1000);
  text('двор', 155, 112, 496, '#ffd96c', 1000);
  text(name, 44, 124, 605, '#fff', 900, 735);
  const words = (note || 'Слепи снеговика, укрась двор и позови друзей в гости.').split(/\s+/);
  const lines = [''];
  c.font = '700 36px Nunito, sans-serif';
  for (const word of words) {
    const candidate = (lines.at(-1) + ' ' + word).trim();
    if (lines.at(-1) && c.measureText(candidate).width > 735 && lines.length < 3) lines.push(word);
    else lines[lines.length - 1] = candidate;
  }
  lines.forEach((v, i) => text(v, 36, 124, 670 + 47 * i, '#edf5ff', 700, 740));
  c.fillStyle = '#ffcf50';
  c.beginPath();
  c.roundRect(120, 825, 465, 103, 54);
  c.fill();
  text('Открыть двор   →', 41, 175, 890, '#432805', 1000, 355);
  text('Нажми на открытку, чтобы открыть двор в браузере', 24, 124, 991, '#e1edff', 700);
  const jpeg = Uint8Array.from(atob(out.toDataURL('image/jpeg', 0.94).split(',')[1]), (ch) =>
    ch.charCodeAt(0)
  );
  return pdf(jpeg, url);
}

export function invitePanel({ popup, scene, view, entryURL }) {
  const { btn } = UI;
  popup(
    'Поделиться двором',
    `<section id="invite">
    <div class="sendMain">
      <div class="dest"><button aria-pressed="true" data-yard>Мой двор</button><button aria-pressed="false" data-home>Конструктор</button></div>
      <img alt="" class="shareShot">
      <p class="destHint"></p>
      <label class="greeting">Пожелание <small>по желанию</small>
        <input aria-label="Пожелание" id="greeting" type="text" maxlength="100" placeholder="Например, с Новым годом!"></label>
      <p id="cameraNote" hidden></p>
    </div>
    <div class="sendTools">
      <button class="primary wide" data-send hidden>${UI.icon('share')} Отправить ссылку</button>
      <button class="primary wide" data-rich>${UI.icon('share')} Скопировать приглашение</button>
      <button class="secondary wide" data-pdf>Скачать приглашение PDF</button>
      <p>Вставь приглашение туда, где поддерживают ссылки с названием. В обычном тексте будет виден адрес. Для чата подойдёт открытка PDF.</p>
      <div class="pair"><input aria-label="Ссылка на двор" readonly>${btn('link', 'link', 'Копировать', 'primary', true)}</div>
      <div class="fileTypes"><button data-md>Markdown</button><button data-do="export">Файл двора</button></div>
      <label class="check"><input type="checkbox"> Открыть как заставку без кнопок</label>
      <div class="images">
        <b>Фото моего двора</b>
        <div class="fileTypes"><button data-do="photo">Скачать PNG</button><button data-do="jpeg">JPEG</button></div>
        <div class="fileTypes"><button data-png>Скопировать снимок</button><button data-do="card" aria-label="Открытка с названием · PNG">Открытка</button></div>
      </div>
      <p role="status" id="feedback"></p>
    </div>
  </section>`
  );
  const root = document.querySelector('#invite');
  const get = (sel) => root.querySelector(sel);
  const yard = get('[data-yard]'),
    home = get('[data-home]'),
    mode = get('[type=checkbox]'),
    field = get('#greeting');
  const input = get('[readonly]'),
    msg = get('#feedback'),
    img = get('.shareShot');
  const shot = view.shot('image/jpeg', Math.min(1280, Math.round((1600 * innerWidth) / innerHeight)));
  const followed = scene.items.find((q) => q.follow);
  const packed = Studio.pack(scene);
  let generic = false;
  function refresh() {
    const note = field.value.trim();
    const fragment = generic ? '' : packed;
    const tail =
      note && !mode.checked
        ? (fragment ? '~' : '#~') +
          encodeURIComponent(new TextDecoder().decode(new TextEncoder().encode(note)))
        : '';
    input.value = entryURL + (mode.checked ? '?wallpaper=1' : '') + fragment + tail;
    msg.textContent = mode.checked ? 'Нажми на фон, чтобы показать кнопки.' : '';
  }
  function setTarget(v) {
    generic = v;
    img.src = v ? 'assets/welcome.jpg' : shot;
    home.setAttribute('aria-pressed', v);
    yard.setAttribute('aria-pressed', !v);
    get('.destHint').textContent = v
      ? 'Открывает конструктор. Твоя работа останется у тебя.'
      : 'Друзья увидят эту расстановку и смогут сохранить копию. Длинные ссылки лучше отправлять файлом двора.';
    get('.check').hidden = get('.images').hidden = get('[data-do=export]').hidden = v;
    get('#cameraNote').hidden = v || !followed;
    if (followed)
      get('#cameraNote').textContent =
        'Камера следует за героем «' + (followed.label || Space.types[followed.type]) + '».';
    mode.checked = false;
    field.disabled = false;
    refresh();
  }
  home.onclick = () => setTarget(true);
  yard.onclick = () => setTarget(false);
  field.oninput = refresh;
  mode.onchange = () => {
    field.disabled = mode.checked;
    refresh();
  };
  input.onfocus = () => input.select();
  setTarget(false);
  const title = () => (generic ? 'Снежный двор' : 'Снежный двор · ' + scene.name);
  function action(sel, fn) {
    const button = get(sel);
    button.onclick = async () => {
      button.disabled = true;
      try {
        msg.textContent = await fn();
      } catch {
        input.select();
        msg.textContent = 'Не удалось выполнить действие. Скопируй выделенную ссылку вручную.';
      } finally {
        button.disabled = false;
      }
    };
  }
  if (typeof navigator.share === 'function') {
    get('[data-send]').hidden = false;
    get('[data-rich]').className = 'secondary wide';
    action('[data-send]', async () => {
      try {
        await navigator.share({ title: title(), url: input.value });
        return 'Ссылка передана в меню отправки.';
      } catch (error) {
        if (error.name === 'AbortError') return '';
        input.focus();
        input.select();
        return 'Меню отправки недоступно. Нажми «Копировать» или скачай PDF.';
      }
    });
  }
  action('[data-rich]', async () => {
    const a = document.createElement('a');
    a.textContent = title();
    a.href = input.value;
    await clipboardText(input.value, a.outerHTML);
    return 'Приглашение скопировано. Вставь его в сообщение.';
  });
  action('[data-md]', async () => {
    const name = title().replace(/[\\[\]*_~`<>]/g, '\\$&');
    await clipboardText('[' + name + '](' + input.value.replaceAll('(', '%28').replaceAll(')', '%29') + ')');
    return 'Ссылка для Markdown скопирована.';
  });
  action('[data-png]', async () => {
    const src = view.shot();
    const buf = Uint8Array.from(atob(src.split(',')[1]), (ch) => ch.charCodeAt(0));
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': new Blob([buf], { type: 'image/png' }) }),
      ]);
    } catch {
      return 'Браузер не разрешил копирование. Нажми «Скачать PNG».';
    }
    return 'Снимок скопирован.';
  });
  action('[data-pdf]', async () => {
    if (input.value.length > 64000) return 'Двор слишком большой для PDF. Выбери «Файл двора».';
    const file = await makeInvitation(
      img.src,
      generic ? 'Заходи в гости!' : scene.name,
      mode.checked ? '' : field.value.trim(),
      input.value
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = 'Снежный двор.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return 'Открытка готова. Отправь PDF друзьям.';
  });
}
