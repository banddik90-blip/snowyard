;async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 360, height: 740 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    })
  const p = await ctx.newPage(),
    errors = []
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => errors.push(e.message))
  const tap = (selector) => p.locator(selector).tap()
  const check = (v, why) => {
    if (!v) throw Error(why)
  }
  const other = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 1366, height: 768 } })
  try {
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        value: async (data) => {
          if (window.cancelSheet) throw new DOMException('Cancel', 'AbortError')
          window.received = data
        },
      })
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (t) => {
            window.copied = t
          },
        },
      })
    })
    await p.goto(page.url().split(/[?#]/)[0])
    await tap('#enterYard')
    await tap('[data-tab="1"]')
    await p.getByRole('button', { name: 'Гусь', exact: true }).tap()
    await p.locator('#residentName').fill('Арктика')
    await tap('#editor [data-do=close]')
    await tap('[data-do=watch]')
    await p.selectOption('#cameraPath', '3')
    await p.locator('#hero').selectOption({ index: (await p.locator('#hero option').count()) - 1 })
    await tap('[data-do=edit]')
    await tap('header [data-do=share]')
    await p.locator('#greeting').fill('Заходи в гости ❄')
    const url = await p.inputValue('#invite [readonly]')
    check(url.includes('#v4-'), 'Слежение v4')
    check(await p.locator('#invite [data-send]').isVisible(), 'Нет системной отправки')
    await tap('#invite [data-send]')
    check(await p.evaluate((url) => window.received?.url === url, url), 'Содержимое системной отправки')
    await p.evaluate(() => {
      window.cancelSheet = true
    })
    await tap('#invite [data-send]')
    check(!(await p.evaluate(() => window.copied)), 'При отмене не копировать')
    await tap('[data-do=link]')
    check(await p.evaluate((url) => window.copied === url, url), 'Копирование вручную')
    const desktop = await other.newPage()
    await desktop.goto(url)
    check((await desktop.innerText('#giftNote')).includes('Заходи'), 'Пожелание')
    await desktop.locator('[data-do=edit]').click()
    await desktop.locator('header [data-do=share]').click()
    const back = await desktop.inputValue('#invite [readonly]')
    // The local gallery chooses a unique name when copying another «Мой дворик».
    const unchanged = await p.evaluate(
      ([a, b]) => {
        const first = Studio.unpack(new URL(a).hash.split('~')[0])
        const second = Studio.unpack(new URL(b).hash)
        return Studio.pack({ ...second, name: first.name }) === Studio.pack(first)
      },
      [url, back],
    )
    check(unchanged, 'Расстановка и герой после копирования на ПК')
    await p.goto(back)
    await tap('[data-do=edit]')
    await p.reload()
    await tap('[data-do=list]')
    check((await p.innerText('#editor')).includes('Арктика'), 'Гусь остался в копии после перезагрузки')
    check(!errors.length, errors.join(', '))
  } finally {
    await ctx.close()
    await other.close()
  }
}
