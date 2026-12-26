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
    'Проведи пальцем по небу, чтобы облететь двор. Два пальца вместе сдвигают камеру.',
  ],
  [
    'Подойди поближе',
    'Прокрути колёсико над двором. Вернуться к общему виду можно клавишей F.',
    '#canvas',
    'zoom',
    'Разведи два пальца, чтобы приблизиться. Сведи их, чтобы увидеть больше.',
  ],
  [
    'Выбери снеговика',
    'Щёлкни по снеговику или добавь его на панели внизу. Выбранный герой остановится.',
    '[data-tab="0"]',
    'pick',
    'Коснись снеговика или добавь его внизу. Выбранный герой остановится.',
  ],
  [
    'Примерь наряд',
    'Открой «Вид» и смени шапку. Героя можно перетащить мышью, а с Alt — повернуть.',
    '#editor',
    'modify',
    'Во вкладке «Вид» смени шапку. Перетаскивай героя пальцем. Для разворота открой «Поворот».',
  ],
  [
    'Настрой двор',
    'Нажми верхнюю кнопку слева. Там размер двора, рельеф, свет и ветер. Справа находятся пауза и камера.',
    '[data-do="setup"]',
    'settings',
    'Закрой карточку крестиком и нажми на ползунки слева. Там размер двора, снег, свет и ветер.',
  ],
  [
    'Пригласи друзей',
    'Нажми «Поделиться». Там можно скопировать ссылку или отправить приглашение с фотографией двора.',
    '[data-do="share"]',
    'share',
    'Нажми жёлтую кнопку со стрелкой вверху. Отправь ссылку или скачай открытку для друзей.',
  ],
];
const touchHelp = `<p><strong>Камера.</strong> Веди пальцем по фону. Двигай два пальца вместе для сдвига. Сведи их для общего плана или разведи для крупного. Кнопка «Общий вид» вернёт камеру.</p>
<p><strong>Герой.</strong> Коснись его, чтобы остановить. Перетащи по снегу. Во вкладке «Поворот» веди по герою вбок. «Место» меняет положение, «Размер» — ширину X, высоту Y и глубину Z. Подстрой значения кнопками − и +. Стрелка рядом с крестиком сворачивает панель.</p>
<p><strong>Декор.</strong> Включи «Кисть» и выбери предмет. В режиме «Ставить» коснись снега или другого предмета. Ластик убирает декор. Стрелки «Отменить» и «Повторить» управляют историей.</p>
<p><strong>Прогулка.</strong> Нажми треугольник вверху. Коснись снеговика для броска снежка. Выбери морковку и коснись снега. Если кнопки исчезли, коснись неба.</p>
<p><strong>Сохранение.</strong> Двор остаётся в этом браузере. Нажми на название, чтобы открыть галерею. Перенести работу на другое устройство можно ссылкой или файлом.</p>`;
const topics = [
  [
    'Снеговики',
    'Добавить героя, сменить шапку и шарф. Щёлкни по герою, чтобы открыть его настройки.',
    'snow',
  ],
  ['Полёт снегиря', 'В «Друзьях» выбери снегиря. Задай дальность полёта и нажми «Взлететь».', 'friends'],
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
    if (innerHeight >= innerWidth) {
      const distance = Math.max(6.6, (6.1 * innerHeight) / innerWidth);
      view.recall([1.37, 1.9, distance, 1.37, 1, 0]);
      return;
    }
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
    cover.querySelector('p').textContent = UI.touch()
      ? 'Коснись снеговика, наряди его и позови друзей в гости.'
      : 'Слепи снеговика, укрась свой зимний двор и позови друзей в гости.';
    $('#learnYard svg').innerHTML = UI.touch()
      ? '<path d="M8 12V5a2 2 0 0 1 4 0v5l6 2a3 3 0 0 1 2 3l-1 6H9l-6-7a2 2 0 0 1 3-2l2 2Z"/>'
      : '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 7v3"/>';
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
  $('#learnYard').onclick = startLesson;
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
    const [title, original, selector, , gesture] = lessons[i];
    const desc = UI.touch() ? gesture : original;
    lesson.dataset.step = i + 1;
    lesson.innerHTML = `<div aria-live="polite"><small>Шаг ${i + 1} из ${lessons.length}</small><h2>${title}</h2><p>${desc}</p></div>
      <div class="lessonControls"><button aria-label="Завершить обучение">Закончить</button>${i ? '<button data-prev>Назад</button>' : ''}<button data-next>${i === lessons.length - 1 ? 'Готово' : 'Далее →'}</button></div>`;
    if (i > 1) $(selector)?.classList.add('hintTarget');
    lesson.querySelector('button').onclick = stop;
    if (i) lesson.querySelector('[data-prev]').onclick = () => show(i - 1);
    lesson.querySelector('[data-next]').onclick = () => show(i + 1);
  }
  function startLesson() {
    // The cover has already closed the tools. Keep the starter camera restored on exit.
    if (cover.open) leave();
    else {
      modal.close();
      prepare();
    }
    show(0);
  }
  function event(kind) {
    if (lessons[step]?.[3] === kind) show(step + 1);
  }
  function updateHint() {
    if (step < 0) return;
    const [, mouse, , , touch] = lessons[step];
    lesson.querySelector('p').textContent = UI.touch() ? touch : mouse;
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
      <div class="mouseKeys">${UI.touch() ? '<div><b>Палец</b>Обзор и перенос</div><div><b>Разведи</b>Приближение</div><div><b>Два пальца</b>Сдвиг камеры</div>' : '<div><b>Левая кнопка</b>Обзор и перенос</div><div><b>Колёсико</b>Приближение</div><div><b>Правая кнопка</b>Сдвиг камеры</div>'}</div>
      <input type="search" aria-label="Найти действие" placeholder="Найти действие или настройку" id="helpSearch">
      <div id="guideRoutes"></div><details>${UI.touch() ? '<summary>Жесты и игры во дворе</summary>' + touchHelp : `<summary>Мышь, клавиши и игры во дворе</summary>${helpText}<p>F1 открывает эту справку. Свернуть обучение можно клавишей Esc.</p>`}</details>
    </div>`
    );
    $('[data-learn]').onclick = startLesson;
    $('[data-welcome]').onclick = open;
    const field = $('#helpSearch'),
      routes = $('#guideRoutes');
    const fold = (t) => t.trim().toLowerCase().replaceAll('ё', 'е');
    function list() {
      routes.replaceChildren();
      for (const [name, original, action] of topics) {
        const note =
          (UI.touch() &&
            {
              snow: 'Коснись героя, чтобы сменить шапку или шарф.',
              views: 'Ракурсы и сетка. Для сброса нажми «Общий вид».',
            }[action]) ||
          original;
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
    if (!UI.touch()) field.focus();
  }
  return {
    open,
    leave,
    help,
    event,
    stop,
    seenBefore,
    updateHint,
    markEntered,
    get teaching() {
      return step >= 0;
    },
    get opened() {
      return cover.open;
    },
  };
}
