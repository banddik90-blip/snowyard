// The recipient gets the placed decorations, never the sender's calendar.
const key = 'snowyard:post:1';
const chapters = [
  [
    'Письмо из сугроба',
    'Гоша',
    'Я вёз друзьям коробку ёлочных шаров, но угодил в сугроб. Вокруг одни следы. Позови меня во двор, вместе разберёмся!',
    'Добавь гуся из раздела «Друзья».',
    1,
    11,
    0,
    'Первая искра',
  ],
  [
    'След от варежки',
    'Гоша',
    'Рядом с моими лапками отпечаталась варежка. Кто-то подхватил коробку, пока я отряхивал перья. Нужен помощник со снежным чутьём.',
    'Слепи нового снеговика.',
    0,
    0,
    4,
    'Следопыт',
  ],
  [
    'Свидетель в ветвях',
    'Снеговик',
    'На ветке мелькнуло красное пятнышко. Я помахал ему, а в ответ услышал свист. Снегирь видел, куда покатилась коробка!',
    'Позови снегиря во двор.',
    1,
    3,
    1,
    'Сосновый лес',
  ],
  [
    'Свет за калиткой',
    'Снегирь',
    'Сверху было видно, как блестящая лента тянется к калитке. За ней уже темно. Давай зажжём свет, чтобы никто не споткнулся.',
    'Поставь фонарь в разделе «Декор».',
    2,
    6,
    2,
    'Месяц',
  ],
  [
    'Шорох под санками',
    'Гоша',
    'При свете фонаря я нашёл полозья. А под ними притаился кто-то ушастый. Оставим ему угощение, чтобы он вышел из укрытия.',
    'Положи морковку на снег щелчком мыши.',
    'carrot',
    0,
    5,
    'Заячье сердце',
  ],
  [
    'Горка с секретом',
    'Зайчик',
    'Я и правда подобрал коробку. Хотел довезти её на санках, а они съехали с горки сами. Прокатимся по следу?',
    'Поставь санки во дворе.',
    2,
    7,
    3,
    'На горке',
  ],
  [
    'Ночной снег',
    'Зайчик',
    'Санки привели нас к ёлке. На снегу остался ровный прямоугольник размером с коробку. Снег идёт всё гуще. Успеем заглянуть под ветки?',
    'Выбери «Снегопад» в разделе «Погода».',
    3,
    2,
    1,
    'Тихий снег',
  ],
  [
    'В ветвях',
    'Гоша',
    'Коробка нашлась! Мы уже собрались домой, когда из веток выпала крошечная золотая звезда. Под ней записка с просьбой украсить ёлку.',
    'Поставь нарядную ёлочку.',
    2,
    4,
    0,
    'Путеводная',
  ],
  [
    'Гость с юга',
    'Пингвин',
    'Это я оставил записку. Дома я встречаю праздник на льду. Поможешь выбрать, как подписать мою открытку?',
    'Дай имя любому жителю во вкладке «Вид» и нажми «Готово».',
    'name',
    0,
    3,
    'Чужих нет',
  ],
  [
    'Полосы в небе',
    'Снегирь',
    'Пингвин рассказал, что даже небо иногда наряжается к празднику. Давайте выключим фонарик на минуту и посмотрим вверх.',
    'Выбери «Сияние» в разделе «Пейзаж».',
    4,
    2,
    4,
    'Полярная ночь',
  ],
  [
    'Обмен подарками',
    'Снеговик',
    'Когда все разошлись, я заметил под ёлкой пустое место. Гоша всю неделю развозил подарки, а про себя забыл. Оставим ему сюрприз?',
    'Добавь подарок в разделе «Декор».',
    2,
    5,
    2,
    'Спасибо, Гоша',
  ],
  [
    'Последний шар',
    'Гоша',
    'В коробке оказался маленький домик, совсем как наш. Соберём всех у ёлки для общей фотографии. Хочу оставить этот вечер на память.',
    'Сохрани общую фотографию кнопкой «Скачать PNG».',
    'photo',
    0,
    5,
    'Наш двор',
  ],
];
const glyphs = ['✦', '❄', '▲', '☾', '♥', '◆'];
export function today() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
function stateFromDisk() {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    if (
      Number.isInteger(v?.start) &&
      v.start > 0 &&
      Number.isInteger(v.done) &&
      v.done >= 0 &&
      v.done <= chapters.length
    )
      return v;
  } catch {}
  return null;
}
export function createPost({ popup, toast, go, put, coverOpen, night, hunt }) {
  const button = document.querySelector('#mailButton');
  const teaser = document.querySelector('#mailTease');
  const modal = document.querySelector('#modal');
  let state = stateFromDisk(),
    persistent = true;
  const unlocked = () => Math.min(chapters.length, Math.max(1, 1 + today() - (state?.start ?? today())));
  const available = () => (state?.done ?? 0) < unlocked();
  function syncProgress() {
    const next = stateFromDisk();
    if (next && (!state || next.done > state.done)) state = next;
  }
  function save() {
    syncProgress();
    try {
      localStorage.setItem(key, JSON.stringify(state));
      persistent = true;
    } catch {
      persistent = false;
    }
  }
  function update() {
    button.classList.toggle('waiting', available());
    button.title = available() ? 'Зимняя почта · новое письмо' : 'Зимняя почта · коллекция';
    teaser.textContent = !state
      ? 'Гоша оставил тебе письмо'
      : available()
        ? 'В почте новое письмо'
        : 'Моя коллекция игрушек';
  }
  function prize(i) {
    const row = chapters[i];
    return { ...Yard.item(Space.bauble, 500, 540, 100, row[6]), extra: i % 6, label: row[7] };
  }
  function open(index) {
    syncProgress();
    if (!state) {
      state = { start: today(), done: 0 };
      save();
    }
    const ready = available(),
      n = state.done;
    const sky = night();
    const i = index ?? (ready ? n : n - 1);
    const [title, who, text, goal, tab, id] = chapters[i];
    const task = tab === 'carrot' && UI.touch() ? 'Коснись снега, чтобы положить морковку.' : goal;
    popup(
      'Зимняя почта',
      `<section id="post">
      <article><div><span class="envelope"></span>Письмо ${i + 1} из ${chapters.length} · ${who}</div>
        <h3>${title}</h3><p>${text}</p>
        ${
          i === n
            ? `<strong>${task}</strong><button class="primary" data-task>Выполнить</button>`
            : `<strong>Твоя игрушка «${chapters[i][7]}»</strong>
        <button class="primary" data-replace>Поставить во двор</button>`
        }
      </article>
      <section class="night"><div><b>Звёзды во дворе</b><small>${sky.mask === 7 ? 'Собраны! Завтра ищи в новых местах.' : 'Найди три звезды и открой салют. Места меняются каждый день.'}</small></div>
      <div>${sky.mask === 7 ? '' : '<button data-find>Найти звёзды</button>'}${sky.won ? '<button data-fire>Зажечь салют</button>' : ''}</div></section>
      <div class="postCount"><b>Мои игрушки · ${n} / 12</b>${i < n && ready ? '<button data-unread>К новому письму →</button>' : ''}</div>
      <div class="baubles">${chapters.map((row, j) => `<button data-prize="${j}" aria-label="${j < n ? 'Поставить ' + row[7] : 'Игрушка ' + (j + 1) + ' пока закрыта'}" title="${j < n ? row[7] : 'Письмо ' + (j + 1)}" ${j < n ? '' : 'disabled'} style="--bulb:${Art.colors[row[6]]}">${j < n ? glyphs[j % 6] : j + 1}</button>`).join('')}</div>
      <p>${n === 12 ? 'Все письма собраны. Игрушки можно ставить в любой свой двор.' : ready ? 'Каждый день открывается новое письмо. Пропущенные остаются в почте.' : 'Завтра придёт следующее письмо. Нажми на игрушку, чтобы поставить её во двор.'}</p>
      ${
        n
          ? '<details><summary>Перечитать письма</summary>' +
            chapters
              .slice(0, n)
              .map((row, j) => `<button data-letter="${j}">${j + 1}. ${row[0]}</button>`)
              .join('') +
            '</details>'
          : ''
      }
      <small>${persistent ? 'Коллекция хранится в этом браузере.' : 'Хранилище недоступно. Коллекция останется до закрытия страницы.'}</small>
    </section>`
    );
    const panel = modal.querySelector('#post');
    panel.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const d = b.dataset;
      if (d.task !== undefined) {
        modal.close();
        go(tab, id);
        toast(task);
      } else if (d.find !== undefined || d.fire !== undefined) {
        modal.close();
        hunt(d.find !== undefined);
      } else if (d.unread !== undefined) open();
      else if (d.letter !== undefined) open(+d.letter);
      else if (d.replace !== undefined || d.prize !== undefined) {
        modal.close();
        put(prize(+(d.prize ?? i)));
      }
    };
  }
  function action(tab, id) {
    syncProgress();
    if (!state || !available() || coverOpen()) return;
    const row = chapters[state.done];
    if (tab !== row[4] || id !== row[5]) return;
    state.done++;
    save();
    update();
    toast('В почте новая игрушка «' + row[7] + '»');
    button.classList.add('delivered');
    setTimeout(() => button.classList.remove('delivered'), 4500);
  }
  function refresh() {
    syncProgress();
    update();
    if (modal.open && modal.querySelector('#post')) open();
  }
  window.addEventListener('storage', (e) => {
    if (e.key === key) refresh();
  });
  let day = today();
  function rollover() {
    if (day !== today()) {
      day = today();
      refresh();
    }
  }
  document.addEventListener('visibilitychange', rollover);
  setInterval(rollover, 30000);
  update();
  return { open, action };
}
