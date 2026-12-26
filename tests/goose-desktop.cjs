async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 1440, height: 840 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
  const p = await ctx.newPage(),
    result = [],
    errors = []
  p.setDefaultTimeout(5800)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-200))
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const expect = (v, key) => {
    if (!v) throw Error(key)
    result.push(key)
  }
  const doc = () =>
    p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']])
  const photo = async (n) => p.screenshot({ path: 'output/playwright/' + n + '.jpg', quality: 94 })
  try {
    await p.goto(page.url().split('#')[0].split('?')[0])
    if (await p.locator('#arrival').isVisible()) await p.locator('#enterYard').click()
    await click('Мои дворы')
    await click('Новый двор')
    await click('Пауза')
    await click('Друзья')
    await photo('flock')
    expect((await p.getByRole('button', { name: 'Гусь', exact: true }).count()) === 1, 'Гусь в каталоге')
    await click('Гусь')
    await p.getByLabel('Имя жителя').fill('Гоша')
    await p.getByLabel('Имя жителя').press('Tab')
    await click('Место')
    expect(!(await p.getByLabel('Высота Y', { exact: true }).count()), 'Лапы на земле')
    await click('Вид')
    await click('Рассмотреть')
    await photo('gooseFront')
    const yaw = p.getByRole('slider', { name: 'Поворот Y' })
    const turn = async (n) => {
      await yaw.focus()
      await yaw.press('Home')
      for (let i = 0; i < n; i++) await yaw.press('PageUp')
      await p.waitForTimeout(140)
    }
    await turn(3)
    await photo('gooseSide')
    await turn(0)
    await photo('gooseBack')
    await click('Отразить')
    await click('Готово')
    const home = (await doc()).items[0]
    expect(home.walk > 0 && home.label === 'Гоша' && home.type === 11, 'Прогулка и имя')
    await click('Поделиться')
    const link = await p.locator('dialog input[readonly]').inputValue()
    const dl = p.waitForEvent('download')
    await click('Файл двора')
    await (await dl).saveAs('output/playwright/goose-export.json')
    await p.keyboard.press('Escape')
    await click('Мои дворы')
    await p.locator('#importFile').setInputFiles('output/playwright/goose-export.json')
    await p.locator('#modal').waitFor({ state: 'hidden' })
    expect((await doc()).items[0].flip === 1, 'Файл сохраняет отражение')
    await p.goto(link)
    await p.getByLabel('Режим камеры').selectOption('3')
    expect((await p.locator('#hero').innerText()).includes('Гоша'), 'Камера видит гуся')
    await click('Сделать копию')
    expect((await doc()).items[0].yaw === home.yaw, 'Ракурс героя по ссылке')
    await click('Декор')
    await click('Кисть')
    await click('Снежки')
    await click('Ластик')
    await p.mouse.click(720, 455)
    await click('Готово')
    expect((await doc()).items.length === 1, 'Ластик сохраняет жителя')
  } finally {
    await ctx.close()
  }
  if (errors.length) throw Error(errors.join())
  return result
}
