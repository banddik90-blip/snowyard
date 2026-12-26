async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 1366, height: 768 } })
  const p = await ctx.newPage(),
    out = [],
    errs = []
  const check = (v, n) => {
    if (!v) throw Error(n)
    out.push(n)
  }
  p.setDefaultTimeout(7500)
  p.on('pageerror', (e) => errs.push(e.message))
  const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
  const shot = async (n) => p.screenshot({ path: 'output/playwright/' + n + '.jpg', quality: 94 })
  const base = page.url().split('#')[0].split('?')[0]
  try {
    await p.route('**/stars.js', async (route) => {
      const res = await route.fetch()
      await route.fulfill({
        response: res,
        body: (await res.text()).replace(
          'function locate(star) {',
          'window.testStars=()=>stars.filter(star=>star.visible).map(locate); function locate(star) {',
        ),
      })
    })
    await p.goto(base)
    await p.locator('#enterYard').click()
    await click('Смотреть')
    await p.selectOption('#cameraPath', '3')
    await click('В редактор')
    await click('Зимняя почта')
    const saved = await p.evaluate(() => localStorage['snowyard:gallery:2'])
    await click('Найти звёзды')
    await p.waitForTimeout(600)
    await shot('hunt')
    await p.keyboard.press('f')
    check(
      (await p.evaluate(() => localStorage.getItem('snowyard:gallery:2'))) === saved,
      'Сохраняет выбор камеры',
    )
    // The projected positions depend on the camera matrix from the last rendered frame.
    const places = () =>
      p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.testStars()))),
          ),
      )
    const first = await places()
    check(first.length === 3, 'Три звезды')
    const find = async (n) => {
      const { x, y } = (await places())[0]
      await p.mouse.click(x, y)
      await p.waitForFunction((count) => window.testStars().length === count, n)
    }
    await find(2)
    await p.reload()
    await click('Зимняя почта')
    await click('Найти звёзды')
    check((await places()).length === 2, 'Прогресс после перезагрузки')
    await find(1)
    await find(0)
    await p.waitForTimeout(1200)
    await shot('huntWin')
    check((await p.locator('#hunt').innerText()).includes('Салют'), 'Финал')
    await p.keyboard.press('Escape')
    check(await p.locator('#hunt').isHidden(), 'Выход')
    await click('Зимняя почта')
    await click('Зажечь салют')
    await p.waitForTimeout(1700)
    await shot('auroraFireworks')
    await p.keyboard.press('Escape')
    check(
      (await p.evaluate(() => localStorage.getItem('snowyard:gallery:2'))) === saved,
      'Не меняет расстановку',
    )
    await p.addInitScript(() => {
      const D = Date
      window.Date = class extends D {
        constructor(...a) {
          super(...(a.length ? a : [D.now() + 86400000]))
        }
      }
    })
    await p.reload()
    await click('Зимняя почта')
    check(await p.getByRole('button', { name: 'Зажечь салют' }).isVisible(), 'Награда не пропала')
    await click('Найти звёзды')
    await p.waitForTimeout(480)
    const tomorrow = await places()
    check(
      tomorrow.length === 3 && tomorrow.some((s, i) => Math.abs(first[i].x - s.x) > 10),
      'Новые места завтра',
    )
  } finally {
    await ctx.close()
  }
  if (errs.length) throw Error(errs.join())
  return out
}
