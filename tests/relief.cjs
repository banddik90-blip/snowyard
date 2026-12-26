async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 1366, height: 768 } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5800)
  const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
  const saved = () =>
    p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']])
  const url = page.url().split('#')[0].split('?')[0]
  const out = {}
  try {
    await p.goto(url)
    if (await p.locator('#arrival').isVisible()) await p.locator('#enterYard').click()
    await click('Мои дворы')
    await click('Новый двор')
    await click('Декор')
    await click('Подарок')
    await click('Место')
    await p.getByLabel('Высота Y', { exact: true }).press('End')
    await click('Готово')
    out.ini = (await saved()).items[0].lift
    await click('Настройки двора')
    await click('Снег')
    await p.getByLabel('По ширине', { exact: true }).selectOption('4')
    await p.getByLabel('В глубину', { exact: true }).selectOption('4')
    await p.getByLabel('Высота холмов').press('End')
    await click('Готово')
    out.changed = (await saved()).items[0].lift
    await p.reload()
    await p.getByRole('button', { name: 'Графика', exact: true }).waitFor()
    out.loaded = (await saved()).items[0].lift
    out.stable = out.changed === out.loaded && out.changed < out.ini
  } finally {
    await ctx.close()
  }
  if (!out.stable) throw Error(JSON.stringify(out))
  return out
}
