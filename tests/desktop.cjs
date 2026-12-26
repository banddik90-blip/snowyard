async (page) => {
  const base = page.url().split('#')[0].split('?')[0]
  if (!/^https?:/.test(base)) throw Error('Сначала открой редактор')
  const ctx = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 1440, height: 840 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
  const p = await ctx.newPage(),
    out = [],
    errors = []
  p.setDefaultTimeout(5800)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error' || /three\./i.test(m.text())) errors.push(m.text().slice(0, 200))
  })
  const click = async (n) => p.getByRole('button', { name: n, exact: true }).click()
  const label = (n) => p.getByLabel(n, { exact: true })
  const check = (v, name) => {
    if (!v) throw Error('Failed ' + name)
    out.push(name)
  }
  const saved = () =>
    p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']])
  const wait = async () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const shot = async (n) => {
    await wait()
    await p.screenshot({ path: 'output/playwright/' + n + '.png' })
  }
  const esc = () => p.keyboard.press('Escape')
  const pause = () => click('Пауза')
  try {
    await p.goto(base)
    if (await p.locator('#arrival').isVisible()) await p.locator('#enterYard').click()
    await pause()
    // Exercise outfit transfer and camera switching on the multi-resident preset.
    await click('Настройки двора')
    await click('Полянка')
    await click('Снеговики')
    await shot('catalog4')
    check((await p.locator('[data-pick]').count()) === 30, '30 looks')
    await label('Коллекция').selectOption('1')
    await label('Поиск в каталоге').fill('Лыж')
    check((await p.locator('[data-pick]:visible').count()) === 1, 'combined filters')
    await label('Размер до добавления').selectOption('75')
    await click('Больше')
    await click('Лыжник')
    let doc = await saved()
    check(
      doc.items.length === 10 && doc.items.slice(-2).every((q) => q.sx === 75 && q.extra === 2),
      'batch scale'
    )
    await label('Имя жителя').fill('Лёва <3')
    await label('Имя жителя').press('Tab')
    await click('Детали')
    await click('Усы')
    await click('Рассмотреть')
    await shot('look4')
    await click('Копировать наряд')
    await click('Готово')
    await click('Предметы во дворе')
    await label('Поиск по двору').fill('лева')
    check((await p.locator('.objectRow:visible').count()) === 1, 'named search')
    await label('Поиск по двору').fill('')
    await p.locator('[data-object="4"]').click()
    await click('Примерить')
    const original = doc.items[4],
      dressed = (await saved()).items[4]
    check(dressed.extra === 3 && dressed.sx === original.sx && original.z === dressed.z, 'paste outfit')
    await click('Отменить')
    check((await saved()).items[4].extra === 0, 'outfit undo')
    await click('Ракурсы и сетка')
    await p.locator('[data-capture="0"]').click()
    const first = (await saved()).shots[0]
    await click('Общий вид')
    await click('Ракурсы и сетка')
    await p.locator('[data-recall="0"]').click()
    await wait()
    await click('Ракурсы и сетка')
    await p.locator('[data-capture="1"]').click()
    check(
      (await saved()).shots[1].every((v, i) => Math.abs(v - first[i]) < 0.01),
      'camera restore'
    )
    await click('Ракурсы и сетка')
    await click('Вид сверху · сетка 25 см')
    await shot('grid4')
    await click('Предметы во дворе')
    await p.locator('[data-object="4"]').click()
    await click('Место')
    await label('Положение X').focus()
    await p.keyboard.press('End')
    check((await saved()).items[4].x !== original.x && (await saved()).items[4].x % 25 === 0, 'move on grid')
    await click('Готово')
    await click('Общий вид')
    await click('Настройки двора')
    await click('Снег')
    await label('Общение').selectOption('0')
    await label('Покрытие').selectOption('3')
    await click('Свет')
    await label('Время').selectOption('1')
    await label('Звёзды').selectOption('0')
    await label('Лучи утром').focus()
    await p.keyboard.press('End')
    await shot('sun4')
    await label('Смена суток').selectOption('1')
    await click('Готово')
    doc = await saved()
    check(
      doc.social === 0 && doc.ground === 3 && doc.cycle === 1 && doc.rays === 100 && doc.twinkle === 0,
      'environment'
    )
    await click('Мои дворы')
    await click('Копия двора')
    await click('Мои дворы')
    check((await p.locator('.slot').count()) === 2, 'gallery copy')
    await esc()
    await click('Поделиться')
    const url = await label('Ссылка на двор').inputValue()
    for (const [name, file] of [
      ['Открытка с названием · PNG', 'snowyard-card.png'],
      ['JPEG', 'snowyard.jpg'],
      ['Файл двора', 'snowyard.json'],
    ]) {
      const dl = p.waitForEvent('download')
      await click(name)
      const d = await dl
      await d.saveAs('output/playwright/' + file)
      check(d.suggestedFilename() === file, file)
    }
    await esc()
    await click('Мои дворы')
    await p.locator('#importFile').setInputFiles('output/playwright/snowyard.json')
    await p.locator('#modal').waitFor({ state: 'hidden' })
    check(
      (await saved()).items[9].label === 'Лёва <3' && (await saved()).items[9].extra === 3,
      'file round trip'
    )
    await p.goto(url)
    await click('Сделать копию')
    check((await saved()).shots[0][0] === first[0] && (await saved()).items[9].extra === 3, 'v3 copy')
    await click('Графика')
    await label('Показывать FPS, объём загруженных ресурсов и нагрузку').check()
    await esc()
    await p.waitForFunction(() => document.querySelector('#meter').textContent.includes('FPS'))
    await click('Смотреть')
    await label('Режим камеры').selectOption('3')
    await label('За кем следить').selectOption('9')
    await p.waitForTimeout(1400)
    await shot('hero4')
    await click('Следующий вид')
    check((await label('За кем следить').inputValue()) === '6', 'next kind')
    await click('Общий вид')
    await click('Морковка')
    await p.mouse.click(725, 558)
    await shot('carrot4')
    check((await label('Морковка').getAttribute('aria-pressed')) === 'false', 'carrot placed')
    await click('В редактор')
    await click('Графика')
    await click('Перезапустить в экономном режиме')
    await p.waitForURL(/safe=1/)
    await click('Графика')
    check((await label('Качество').inputValue()) === 'Экономное', 'safe recovery')
  } catch (e) {
    errors.push(e.message.slice(0, 380))
    await shot('livingerr')
  } finally {
    await ctx.close()
  }
  if (errors.length) throw Error(errors.join('\n'))
  return out
}
