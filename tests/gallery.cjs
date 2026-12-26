async (page) => {
  const base = page.url().split('#')[0].split('?')[0]
  const errors = [],
    result = {}
  function check(name, passed) {
    result[name] = !!passed
    if (!passed) errors.push(name)
  }
  async function tab(ctx) {
    const p = await ctx.newPage()
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base)
    if (await p.locator('#arrival').isVisible()) await p.locator('#enterYard').click()
    await p.locator('[data-tab]').first().waitFor({ state: 'attached' })
    return p
  }
  const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
  const read = (p) => p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2']))
  const current = (p) => p.evaluate(() => localStorage['snowyard:last:2'])
  async function damagedGallery(ctx) {
    const p = await tab(ctx),
      key = await current(p),
      saved = await read(p)
    const prepare = async (value) => {
      await p.evaluate((text) => localStorage.setItem('snowyard:gallery:2', text), value)
      await p.reload()
      await p.locator('[data-tab]').first().waitFor({ state: 'attached' })
      return (await p.evaluate(() => localStorage.getItem('snowyard:gallery:2'))) === value
    }
    check('Оборванная галерея', await prepare('{"abc123":{'))
    check('Неправильный тип', await prepare('[]'))
    const damaged = { ...saved[key], items: [{ type: { toString: 0 } }] }
    const mixed = JSON.stringify({ ...saved, 'second-yard': damaged })
    check('Частичное повреждение', await prepare(mixed))
    await click(p, 'Друзья')
    await click(p, 'Гусь')
    await click(p, 'Готово')
    check('Здоровая запись доступна', (await read(p))[key]?.items?.length === saved[key].items.length + 1)
    check('Соседняя запись сохранена', (await read(p))['second-yard']?.version === 2)
    await p.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Disabled', 'SecurityError')
        },
      }),
    )
    await p.reload()
    await click(p, 'Поделиться')
    check(
      'Ссылка при запрете записи',
      (await p.locator('dialog input[readonly]').inputValue()).includes('#v3-'),
    )
  }
  async function twoTabs(ctx) {
    const p = await tab(ctx),
      k = await current(p)
    const b = await tab(ctx)
    await click(b, 'Мои дворы')
    const event = () =>
      b.evaluate(
        () =>
          new Promise((resolve) => {
            function changed(e) {
              if (e.key !== 'snowyard:gallery:2') return
              window.removeEventListener('storage', changed)
              requestAnimationFrame(() => resolve(true))
            }
            window.addEventListener('storage', changed)
            setTimeout(() => resolve(false), 3500)
          }),
      )
    await click(p, 'Мои дворы')
    let update = event()
    await click(p, 'Новый двор')
    const second = await current(p)
    check('Создание в открытой галерее', (await update) && (await b.locator('.slot').count()) === 2)
    await b.keyboard.press('Escape')
    await click(b, 'Смотреть')
    await b.selectOption('#cameraPath', '3')
    await click(p, 'Мои дворы')
    await p.locator('[data-key="' + k + '"] [data-do=erase]').click()
    update = event()
    await p.locator('#confirm').click()
    check('Удаление активного двора', (await update) && (await b.locator('#total').textContent()) === '0')
    check('Обновление списка героев', (await b.locator('#hero option').count()) === 0)
    if (await b.locator('body.watching').count()) await click(b, 'В редактор')
    await click(b, 'Друзья')
    await click(b, 'Гусь')
    const data = await read(b)
    check('Удалённая работа не вернулась', !data[k] && data[second]?.items.length === 1)
    await click(b, 'Готово')
    await click(b, 'Мои дворы')
    check('Синхронная галерея', (await b.locator('.slot').count()) === 1)
  }
  async function pastedName(ctx) {
    const p = await tab(ctx)
    const startCount = Number(await p.locator('#total').textContent())
    await click(p, 'Друзья')
    await click(p, 'Гусь')
    const name = p.getByLabel('Имя жителя')
    await name.fill('Гоша\tс подарком')
    await name.press('Tab')
    await click(p, 'Готово')
    await click(p, 'Поделиться')
    const hash = (await p.locator('dialog input[readonly]').inputValue()).split('#')[1]
    result.share = !!hash
    await p.keyboard.press('Escape')
    await p.reload()
    result.remaining = await p.locator('#total').textContent()
    const saved = (await read(p))[await current(p)]
    result.name = saved.items.at(-1)?.label
    check(
      'Имя из буфера обмена',
      result.share && Number(result.remaining) === startCount + 1 && result.name === 'Гоша с подарком',
    )
    const original = { ...saved, name: 'Работа из старой версии' }
    original.items.at(-1).label = 'Белый\tгусь'
    await p.evaluate(
      ({ key, original }) => {
        localStorage.setItem('snowyard:gallery:2', JSON.stringify({ [key]: original }))
      },
      { key: await current(p), original },
    )
    await p.reload()
    await click(p, 'Поделиться')
    const restored = await p
      .locator('dialog input[readonly]')
      .evaluate((el) => Studio.unpack(new URL(el.value).hash))
    check('Старое имя', restored?.items.at(-1).label === 'Белый гусь' && restored.name === original.name)
  }
  async function transientFailure(ctx) {
    const p = await tab(ctx),
      key = await current(p)
    const startCount = (await read(p))[key].items.length
    const b = await tab(ctx)
    await b.evaluate(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) {
        if (k === 'snowyard:gallery:2') {
          Storage.prototype.setItem = set
          throw new DOMException('Full', 'QuotaExceededError')
        }
        set.call(this, k, v)
      }
    })
    await click(b, 'Друзья')
    await click(b, 'Гусь')
    await click(b, 'Готово')
    check('Сбой записи', (await read(p))[key].items.length === startCount)
    await click(p, 'Мои дворы')
    await p.locator('#modal [data-do=erase]').click()
    await p.locator('#confirm').click()
    await click(b, 'Друзья')
    await click(b, 'Гусь')
    await click(b, 'Готово')
    check('Нет отката чужой работы', !Object.hasOwn(await read(p), key))
    await click(b, 'Поделиться')
    check(
      'Возможность спасти свою работу',
      await b
        .locator('dialog input[readonly]')
        .evaluate((el, n) => Studio.unpack(new URL(el.value).hash).items.length === n + 2, startCount),
    )
  }
  async function editsAcrossTabs(ctx) {
    const p = await tab(ctx)
    await click(p, 'Мои дворы')
    const old = await current(p)
    await click(p, 'Новый двор')
    const k = await current(p)
    await click(p, 'Друзья')
    await click(p, 'Гусь')
    await click(p, 'Готово')
    const b = await tab(ctx)
    await click(b, 'Пауза')
    await click(b, 'Друзья')
    await click(b, 'Гусь')
    await click(p, 'Мои дворы')
    const rename = async (id, name) => {
      await p.locator('[data-key="' + id + '"] [data-do=rename]').click()
      await p.locator('#modal form input').fill(name)
      const wait = b.evaluate(
        () =>
          new Promise((resolve) => {
            function changed(e) {
              if (e.key === 'snowyard:gallery:2') {
                window.removeEventListener('storage', changed)
                resolve(true)
              }
            }
            window.addEventListener('storage', changed)
            setTimeout(() => resolve(false), 4000)
          }),
      )
      await p.locator('#modal form input').press('Enter')
      if (!(await wait)) throw Error('Нет события сохранения')
    }
    await b.locator('#residentName').fill('Рабочее имя')
    await rename(old, 'Другой двор')
    check(
      'Черновик соседнего двора',
      (await b.locator('#residentName').isVisible()) &&
        (await b.locator('#residentName').inputValue()) === 'Рабочее имя',
    )
    if (await b.locator('#residentName').isVisible()) await click(b, 'Готово')
    await rename(k, 'Новое название')
    check('Имя видно', (await b.locator('#yardName').textContent()) === 'Новое название')
    check('История цела', await b.locator('[data-do=undo]').isEnabled())
    await p.locator('[data-key="' + k + '"] [data-do=duplicate]').click()
    const other = await current(p)
    const original = JSON.stringify((await read(p))[other])
    await click(p, 'Мои дворы')
    await p.locator('[data-key="' + k + '"] [data-do=erase]').click()
    await b.keyboard.down('Alt')
    await b.mouse.move(683, 405)
    await b.mouse.down()
    await b.mouse.move(705, 405, { steps: 5 })
    await p.locator('#confirm').click()
    await b.waitForFunction(() => document.querySelector('#yardName').textContent === 'Другой двор')
    await b.mouse.move(815, 405, { steps: 5 })
    await b.mouse.up()
    await b.keyboard.up('Alt')
    const data = await read(p)
    check(
      'Жест не меняет чужую работу',
      data[old].items[0].yaw === 6 && JSON.stringify(data[other]) === original,
    )
  }
  async function capacityAndFiles(ctx) {
    const p = await tab(ctx)
    const share = await p.evaluate(() => {
      const all = {}
      for (let i = 0; i < 20; i++) all['scene-' + i] = { ...Studio.fresh(true), name: 'Тест ' + i }
      localStorage.setItem('snowyard:gallery:2', JSON.stringify(all))
      localStorage.setItem('snowyard:last:2', 'scene-0')
      return Studio.pack(Studio.fresh())
    })
    await p.reload()
    await p.goto(base + share)
    await click(p, 'Сделать копию')
    check(
      'Все 20 сохранены',
      (await p.locator('.slot').count()) === 20 &&
        (await p.locator('#modal').textContent()).includes('20 мест'),
    )
    await p.locator('[data-do=erase]').last().click()
    await p.locator('#confirm').click()
    await click(p, 'Сохранить копию')
    check(
      'Освободить место',
      Object.keys(await read(p)).length === 20 && (await p.locator('#total').textContent()) === '8',
    )
    await click(p, 'Мои дворы')
    await p.locator('[data-do=erase]').first().click()
    await p.locator('#confirm').click()
    for (const text of ['{', '{"format":"snowyard","scene":"#v4-corrupt"}', ' '.repeat(165000)]) {
      await p
        .locator('#importFile')
        .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from(text) })
      await p.locator('#fileError:not(:empty)').waitFor()
      check('Повреждённый файл ' + text.length, Object.keys(await read(p)).length === 19)
      await p.keyboard.press('Escape')
      await click(p, 'Мои дворы')
    }
    await p.keyboard.press('Escape')
    await click(p, 'Поделиться')
    check('Совпадение ссылки', (await p.locator('dialog input[readonly]').inputValue()).endsWith(share))
  }
  for (const run of [
    damagedGallery,
    twoTabs,
    pastedName,
    transientFailure,
    editsAcrossTabs,
    capacityAndFiles,
  ]) {
    const ctx = await page
      .context()
      .browser()
      .newContext({ viewport: { width: 1366, height: 768 } })
    try {
      await run(ctx)
    } finally {
      await ctx.close()
    }
  }
  if (errors.length) throw Error(JSON.stringify({ errors, result }))
  return result
}
