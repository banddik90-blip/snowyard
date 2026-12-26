;async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 320, height: 568 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
  const p = await ctx.newPage(),
    errors = []
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => errors.push(e.message))
  const tap = (selector) => p.locator(selector).tap()
  const check = (v, why) => {
    if (!v) throw Error(why)
  }
  const visible = async (selector) => {
    const bad = await p.locator(selector).evaluateAll((nodes) =>
      nodes.flatMap((el) => {
        if (!el.getClientRects().length) return []
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return r.left < -1 ||
          r.right > innerWidth + 1 ||
          r.top < -1 ||
          r.bottom > innerHeight + 1 ||
          r.height < 43 ||
          !el.contains(hit)
          ? [el.id || el.ariaLabel || el.textContent.trim()]
          : []
      }),
    )
    check(!bad.length, 'Недоступны ' + bad.join(', '))
  }
  try {
    await p.goto(page.url().split(/[?#]/)[0])
    await p.waitForSelector('#arrival[open]')
    await p.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [430, 932],
      [932, 430],
      [768, 1024],
      [1180, 820],
      [580, 780],
    ]) {
      await p.setViewportSize({ width, height })
      await visible('#arrival button')
    }
    await tap('#enterYard')
    await tap('[data-tab="0"]')
    await tap('[data-pick="0"]')
    await tap('[data-mode=scale]')
    for (const axis of ['sx', 'sy', 'sz']) {
      await tap('[data-value=' + axis + '] ~ [data-step="1"]')
      check((await p.inputValue('[data-value=' + axis + ']')) === '101', 'Точный шаг размера ' + axis)
    }
    await tap('[data-mode=translate]')
    const z = Number(await p.inputValue('[data-value=z]'))
    await tap('[data-value=z] ~ [data-step="1"]')
    check(Number(await p.inputValue('[data-value=z]')) === z + 1, 'Шаг глубины 1 см')
    await tap('#editor [data-do=fold]')
    await tap('[data-do=undo]')
    await tap('[data-do=redo]')
    await tap('[data-do=quality]')
    check((await p.inputValue('#fps')) === '30', 'Стартовый лимит для сенсорного устройства')
    await tap('#modal [data-do=dismiss]')
    for (const [width, height] of [
      [820, 1180],
      [1180, 820],
      [412, 915],
      [915, 412],
      [320, 568],
      [568, 320],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForFunction(() => Math.abs(canvas.width / canvas.height - innerWidth / innerHeight) < 0.01)
      check(
        await p.locator('#canvas').evaluate((c) => c.width * c.height <= 1300000),
        'Разрешение на планшете',
      )
      await visible('header button, nav button, aside button')
      await tap('[data-tab="0"]')
      await visible('#palette > button, .paletteTools input, .paletteTools select, .paletteTools button')
      await tap('[data-pick="0"]')
      await visible('#editor .row button, #editor .tools button')
      check(
        await p.locator('#editor h2').evaluate((el) => el.offsetHeight < 30),
        'Разрыв названия героя на ' + width,
      )
      await tap('#editor [data-do=close]')
      await tap('[data-do=watch]')
      await visible('#watchBar button, #watchBar select')
      await tap('[data-do=edit]')
    }
    // Headless browsers do not open a system keyboard. Reduce only the visual viewport.
    await p.setViewportSize({ width: 360, height: 740 })
    const kb = (height) =>
      p.evaluate((h) => {
        Object.defineProperty(visualViewport, 'height', { value: h, configurable: true })
        visualViewport.dispatchEvent(new Event('resize'))
      }, height)
    const field = async (selector, h) => {
      await p.locator(selector).tap()
      await kb(h)
      await p.waitForTimeout(120)
      const r = await p.locator(selector).boundingBox()
      check(r.y >= 0 && r.y + r.height < h + 1, selector + ' ' + JSON.stringify(r))
      await p.locator(selector).fill('Луна')
      await p.evaluate(() => {
        delete visualViewport.height
        visualViewport.dispatchEvent(new Event('resize'))
      })
    }
    await tap('[data-tab="0"]')
    await field('#search', 310)
    await p.locator('#search').fill('')
    await tap('[data-pick="0"]')
    await field('#residentName', 310)
    await tap('#editor [data-do=close]')
    await tap('header [data-do=share]')
    await field('#greeting', 288)
    await p.setViewportSize({ width: 740, height: 360 })
    await field('#greeting', 147)
    check(!errors.length, errors.join(', '))
  } finally {
    await ctx.close()
  }
}
