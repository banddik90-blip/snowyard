const seen = 'snowyard:welcome:1';
const $ = (s) => document.querySelector(s);

function coverScene(bg) {
  const s = Studio.fresh(true);
  Object.assign(s, { bg, glow: 95, sparkle: 70, weather: 1, wind: 16 });
  function piece(type, x, z, size = 100, yaw = 0, color = 0, other = {}) {
    s.items.push({ ...Studio.convert(Yard.item(type, 500, 540, size, color)), x, z, yaw, walk: 0, ...other });
  }
  piece(4, 415, -205, 144, 0, 0);
  piece(4, -254, -248, 130, 0, 1);
  piece(5, 8, 7, 82, 12, 4);
  piece(5, -44, 16, 65, -10, 2);
  piece(0, 104, 12, 115, -18, 0, { arm: 2, face: 0 });
  piece(Space.goose, 250, 59, 103, -33);
  piece(6, 23, -272, 95);
  piece(1, 317, -106, 79, -22, 2);
  return s;
}

const lessons = [
  [
    'Осмотрись',
    'Зажми левую кнопку мыши на небе и потяни. Правая кнопка сдвигает камеру.',
    '#canvas',
    'drag',
  ],
  [
    'Подойди поближе',
    'Прокрути колёсико над двором. Вернуться к общему виду можно клавишей F.',
    '#canvas',
    'zoom',
  ],
  [
    'Выбери снеговика',
    'Щёлкни по снеговику или добавь его на панели внизу. Выбранный герой остановится.',
    '[data-tab="0"]',
    'pick',
  ],
  [
    'Примерь наряд',
    'Открой «Вид» и смени шапку. Героя можно перетащить мышью, а с Alt — повернуть.',
    '#editor',
    'modify',
  ],
  [
    'Настрой двор',
    'Нажми верхнюю кнопку слева. Там размер двора, рельеф, свет и ветер. Справа находятся пауза и камера.',
    '[data-do="setup"]',
    'settings',
  ],
  [
    'Пригласи друзей',
    'Нажми «Поделиться». Там можно скопировать ссылку или отправить приглашение с фотографией двора.',
    '[data-do="share"]',
    'share',
  ],
];
const topics = [
  [
    'Снеговики',
    'Добавить героя, сменить шапку и шарф. Щёлкни по герою, чтобы открыть его настройки.',
    'snow',
  ],
  ['Зимняя почта', 'Письма Гоши и коллекция ёлочных шаров.', 'letters'],
  ['Размер двора', 'Ширина, глубина, высота и готовые сцены.', 'setup'],
  ['Снег и прогулки', 'Рельеф, покрытие, общение и скорость жителей.', 'groundSettings'],
  ['Свет и время', 'Утро, ночь, огни и смена суток.', 'lights'],
  ['Эффекты', 'Ветер, метель, туман, иней и позёмка.', 'air'],
  ['Графика', 'Качество, тени и частота кадров.', 'quality'],
  ['Камера и сетка', 'Ракурсы и вид сверху. F возвращает общий вид.', 'views'],
  ['Персонажи и декор', 'Список предметов, имена, поиск и удаление групп.', 'list'],
  ['Сохранения', 'Мои дворы, переименование и открытие файла.', 'gallery'],
  ['Приглашение', 'Поделиться ссылкой, скачать открытку, файл или фото.', 'share'],
];
export function createWelcome({ view, restore, openMail, run, popup, helpText, prepare }) {
  const cover = $('#arrival'),
    lesson = $('#lesson'),
    modal = $('#modal');
  let step = -1,
    lastLight = 0,
    active = false;
  const seenBefore = () => {
    try {
      return !!localStorage.getItem(seen);
    } catch {
      return false;
    }
  };
  function preview(i) {
    lastLight = i;
    view.update(coverScene(i), true);
    [...cover.querySelectorAll('.skies button')].forEach((el, j) => el.setAttribute('aria-pressed', j === i));
    position();
  }
  function position() {
    if (!cover.open) return;
    const distance = Math.max(6.7, 10.7 / (innerWidth / innerHeight));
    const shift = 1.28 - Math.min(2.6, ((distance * innerWidth) / innerHeight) * 0.116);
    view.recall([shift, 1.97, distance, shift, 1.43, 0]);
  }
  window.addEventListener('resize', position);
  function open() {
    stop();
    modal.close();
    if (cover.open) return;
    prepare();
    document.body.classList.add('welcoming');
    cover.showModal();
    preview(lastLight);
    $('#enterYard').focus({ preventScroll: true });
  }
  function markEntered() {
    try {
      localStorage.setItem(seen, '1');
    } catch {}
  }
  function leave() {
    if (!cover.open) return;
    cover.close();
    document.body.classList.remove('welcoming');
    markEntered();
    restore();
  }
  $('#enterYard').onclick = leave;
  $('#learnYard').onclick = () => {
    leave();
    startLesson();
  };
  $('#coverMail').onclick = () => {
    leave();
    openMail();
  };
  cover.addEventListener('cancel', (e) => {
    e.preventDefault();
    leave();
  });
  cover.querySelectorAll('.skies button').forEach((el, i) => (el.onclick = () => preview(i)));
  function stop() {
    step = -1;
    lesson.hidden = true;
    document.querySelectorAll('.hintTarget').forEach((el) => el.classList.remove('hintTarget'));
  }
  function show(i) {
    stop();
    if (i < 0 || i >= lessons.length) return;
    step = i;
    lesson.hidden = false;
    const [title, desc, selector] = lessons[i];
    lesson.dataset.step = i + 1;
    lesson.innerHTML = `<div aria-live="polite"><small>Шаг ${i + 1} из ${lessons.length}</small><h2>${title}</h2><p>${desc}</p></div>
      <div class="lessonControls"><button aria-label="Завершить обучение">Закончить</button>${i ? '<button data-prev>Назад</button>' : ''}<button data-next>${i === lessons.length - 1 ? 'Готово' : 'Далее →'}</button></div>`;
    if (i > 1) $(selector)?.classList.add('hintTarget');
    lesson.querySelector('button').onclick = stop;
    if (i) lesson.querySelector('[data-prev]').onclick = () => show(i - 1);
    lesson.querySelector('[data-next]').onclick = () => show(i + 1);
  }
  function startLesson() {
    modal.close();
    prepare();
    show(0);
  }
  function event(kind) {
    if (lessons[step]?.[3] === kind) show(step + 1);
  }
  const canvas = $('#canvas');
  canvas.addEventListener('pointerdown', (e) => {
    active = step === 0 && e.button === 0 ? [e.clientX, e.clientY, ...view.remember()] : null;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (
      active &&
      Math.hypot(active[0] - e.clientX, active[1] - e.clientY) > 6 &&
      view.remember().some((v, i) => v !== active[i + 2])
    )
      event('drag');
    active = null;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY) event('zoom');
    },
    { passive: true }
  );
  function help() {
    stop();
    popup(
      'Как играть',
      `<div id="guide">
      <div class="helpLaunch"><button class="primary" data-learn>Пройти обучение</button><button class="secondary" data-welcome>Экран приветствия</button></div>
      <div class="mouseKeys"><div><b>Левая кнопка</b>Обзор и перенос</div><div><b>Колёсико</b>Приближение</div><div><b>Правая кнопка</b>Сдвиг камеры</div></div>
      <input type="search" aria-label="Найти действие" placeholder="Найти действие или настройку" id="helpSearch">
      <div id="guideRoutes"></div><details><summary>Мышь, клавиши и игры во дворе</summary>${helpText}<p>F1 открывает эту справку. Свернуть обучение можно клавишей Esc.</p></details>
    </div>`
    );
    $('[data-learn]').onclick = startLesson;
    $('[data-welcome]').onclick = open;
    const field = $('#helpSearch'),
      routes = $('#guideRoutes');
    const fold = (t) => t.trim().toLowerCase().replaceAll('ё', 'е');
    function list() {
      routes.replaceChildren();
      for (const [name, note, action] of topics) {
        if (!fold(name + ' ' + note).includes(fold(field.value))) continue;
        const b = document.createElement('button');
        b.innerHTML = '<b>' + name + '</b><span>' + note + '</span>';
        b.onclick = () => {
          modal.close();
          run(action);
        };
        routes.append(b);
      }
      if (!routes.children.length)
        routes.textContent = 'Не нашли такую настройку. Попробуй «свет» или «камера».';
    }
    field.oninput = list;
    field.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        routes.querySelector('button')?.click();
      }
    };
    list();
    field.focus();
  }
  return {
    open,
    leave,
    help,
    event,
    stop,
    seenBefore,
    markEntered,
    get teaching() {
      return step >= 0;
    },
    get opened() {
      return cover.open;
    },
  };
}
