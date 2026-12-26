async (page) => {
  const base = page.url().split('#')[0].split('?')[0]
  const ctx = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 1366, height: 768 } })
  const p = await ctx.newPage(),
    result = [],
    errors = []
  p.setDefaultTimeout(5800)
  p.on('pageerror', (e) => errors.push(e.message))
  const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
  const check = (v, n) => {
    if (!v) throw Error(n)
    result.push(n)
  }
  const saved = () => p.evaluate(() => localStorage.getItem('snowyard:gallery:2'))
  const yard = () =>
    p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']])
  const esc = () => p.keyboard.press('Escape')
  const step = async (no) => p.locator('#lesson[data-step="' + no + '"]').waitFor()
  const shot = async (n) => {
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(500)
    await p.screenshot({ path: 'output/playwright/' + n + '.jpg', quality: 94 })
  }
  try {
    await p.goto(base)
    check(await p.locator('#arrival').isVisible(), 'Первый вход')
    const initial = await saved()
    const { items } = await yard()
    const hero = items.findIndex((q) => q.type === 0)
    check(
      hero >= 0 && items[hero].color === 0 && items[hero].hat === 0 && items[hero].walk > 0 &&
        items.filter((q) => q.type < 4 || q.type === 11).length === 1,
      'На старте только один житель — снеговик в красной шапке',
    )
    check(items.some((q) => q.type === 4) && items.some((q) => q.type === 5), 'Ёлка и подарки')
    await shot('welcome-a')
    await click('Утро')
    await p.setViewportSize({ width: 1024, height: 640 })
    await shot('welcome-b')
    await click('Сияние')
    await p.setViewportSize({ width: 1920, height: 1080 })
    await shot('welcome-c')
    await p.setViewportSize({ width: 1366, height: 768 })
    await click('Как играть')
    await step(1)
    await shot('welcome-lesson')
    await p.mouse.move(252, 215)
    await p.mouse.down()
    await p.mouse.move(334, 225, { steps: 10 })
    await p.mouse.up()
    await step(2)
    await p.mouse.wheel(0, -100)
    await step(3)
    await click('Предметы во дворе')
    await p.locator('[data-object="' + hero + '"]').click()
    await step(4)
    await click('Случайный наряд')
    await step(5)
    const dressed = await yard()
    const home = items[hero]
    const q = dressed.items[hero]
    check(
      q.x === home.x &&
        q.z === home.z &&
        q.sx === home.sx &&
        q.label === home.label &&
        JSON.stringify(q) !== JSON.stringify(home),
      'Наряд',
    )
    await click('Настройки двора')
    await step(6)
    await click('Поделиться')
    check(await p.locator('#lesson').isHidden(), 'Обучение завершено')
    await esc()
    await click('Отменить')
    check((await saved()) === initial, 'Возврат к исходной работе')
    await p.reload()
    check(!(await p.locator('#arrival').isVisible()), 'Повторный вход')
    await p.keyboard.press('F1')
    await p.getByLabel('Найти действие').fill('графика')
    await p.keyboard.press('Enter')
    check(await p.locator('#quality').isVisible(), 'Переход к графике')
    await esc()
    await click('Как играть')
    await click('Экран приветствия')
    await esc()
    check((await saved()) === initial, 'Повтор обложки')
    await click('Настройки двора')
    await click('Полянка')
    const group = await saved()
    check((await yard()).items.filter((q) => q.type === 0).length === 3, 'Полянка с тремя снеговиками')
    await p.reload()
    check((await saved()) === group, 'Сохранённый двор остался прежним')
    await click('Настройки двора')
    await click('Один снеговик')
    check((await saved()) === initial, 'Возврат к одному снеговику')
    await click('Отменить')
    check((await saved()) === group, 'Отмена смены композиции')
    await click('Мои дворы')
    await click('Новый двор')
    await click('Позвать Гошу')
    check((await yard()).items[0].type === 11, 'Быстрый старт')
    await click('Отменить')
    check((await yard()).items.length === 0, 'Отмена быстрого старта')
    await p.goto(base + '?wallpaper=1')
    check(await p.locator('#arrival').isHidden(), 'Заставка')
  } finally {
    await ctx.close()
  }
  if (errors.length) throw Error(errors.join())
  return result
}
