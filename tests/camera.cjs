async (page) => {
  const ctx = await page
      .context()
      .browser()
      .newContext({ viewport: { width: 1440, height: 840 } }),
    p = await ctx.newPage(),
    out = {},
    url = page.url().split('#')[0].split('?')[0]
  p.setDefaultTimeout(5800)
  const errors = []
  const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/view.js', async (route) => {
    const r = await route.fetch()
    await route.fulfill({
      response: r,
      body: (await r.text()).replace(
        'renderer.setAnimationLoop(animate);',
        'window.readView=()=>({screen});renderer.setAnimationLoop(animate);'
      ),
    })
  })
  try {
    await p.goto(url)
    if (await p.locator('#arrival').isVisible()) await p.locator('#enterYard').click()
    await click('Пауза')
    const share = await p.evaluate(() => {
      const s = Studio.fresh(true)
      s.items = [-500, 500].map((x, i) => ({
        ...Studio.convert(Yard.item(Space.goose, 500, 540)),
        x,
        yaw: 0,
        walk: 0,
        label: i ? 'Второй' : 'Первый',
      }))
      return Studio.pack(s)
    })
    await p.goto(url + share)
    await click('Сделать копию')
    await click('Смотреть')
    await p.selectOption('#cameraPath', '3')
    await p.waitForTimeout(1800)
    await p.selectOption('#hero', '1')
    const t = await p.evaluate(async () => {
      let outside = 0,
        n = 0
      const start = performance.now()
      while (performance.now() - start < 2100) {
        const { screen } = readView(),
          a = screen(0),
          b = screen(1)
        n++
        if (![a, b].some((q) => q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < innerHeight)) outside++
        await new Promise((r) => requestAnimationFrame(r))
      }
      return { outside, n }
    })
    Object.assign(out, t)
    await p.mouse.move(783, 436)
    await click('В редактор')
    await click('Поделиться')
    const link = await p.locator('dialog input[readonly]').inputValue()
    const dl = p.waitForEvent('download')
    await click('Файл двора')
    await (await dl).saveAs('output/playwright/camera-test.json')
    await p.keyboard.press('Escape')
    await click('Мои дворы')
    await p.locator('#importFile').setInputFiles('output/playwright/camera-test.json')
    await p.locator('#modal').waitFor({ state: 'hidden' })
    await click('Смотреть')
    const mode = async () =>
      [await p.locator('#cameraPath').inputValue(), await p.locator('#hero').inputValue()].join('/')
    out.file = await mode()
    await p.goto(link)
    await p.getByRole('button', { name: 'Сделать копию' }).waitFor()
    out.shared = await mode()
    if (out.outside || out.file !== '3/1' || out.shared !== '3/1')
      throw Error('Камера теряет героев или выбранную цель')
  } catch (e) {
    errors.push(e.message.slice(0, 200))
  } finally {
    await ctx.close()
  }
  if (errors.length) throw Error(errors.join())
  return out
}
