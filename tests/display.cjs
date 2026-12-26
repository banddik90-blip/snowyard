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
  async function windowsAndFallback(ctx) {
    const p = await tab(ctx)
    await p.goto(base + '?safe=1')
    await click(p, 'Графика')
    check(
      'Экономный режим',
      (await p.locator('#quality').evaluate((el) => el.selectedIndex)) === 0 &&
        (await p.inputValue('#fps')) === '30',
    )
    await p.keyboard.press('Escape')
    const bounds = async (label, selector) => {
      const bad = await p.evaluate(
        (sel) =>
          [...document.querySelectorAll(sel)].flatMap((el) => {
            if (!el.getClientRects().length) return []
            const r = el.getBoundingClientRect(),
              name = el.getAttribute('aria-label') || el.textContent.trim() || el.title
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            return !name ||
              r.x < -1 ||
              r.y < -1 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1 ||
              !el.contains(hit)
              ? [name || el.tagName]
              : []
          }),
        selector,
      )
      if (bad.length) errors.push([label, bad])
    }
    for (const [width, height] of [
      [1024, 640],
      [1280, 720],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      await click(p, 'Снеговики')
      await p.waitForTimeout(360)
      await bounds(
        'Редактор ' + width,
        'header button, #dock button, #rail button, .paletteTools input, .paletteTools select, .paletteTools button',
      )
      await p.keyboard.press('Escape')
      await click(p, 'Смотреть')
      await p.selectOption('#cameraPath', '3')
      await p.waitForTimeout(360)
      await bounds('Просмотр ' + width, '#watchBar button, #watchBar select')
      await p.screenshot({ path: 'output/playwright/full-watch-' + width + '.jpg' })
      await p.keyboard.press('Escape')
      result[width] = true
    }
    await p.goto(base + '?wallpaper=1')
    await p.locator('body.watching.asleep').waitFor({ state: 'attached' })
    await p.mouse.click(520, 510)
    await p.locator('#watchBar').waitFor({ state: 'visible' })
    check('Выход из заставки', !(await p.locator('body.asleep').count()))
    await p.addInitScript(() => {
      const make = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : make.call(this, type, ...args)
      }
    })
    await p.goto(base)
    check(
      'Без WebGL',
      (await p.locator('#unsupported').isVisible()) && !(await p.locator('header').isVisible()),
    )
  }
  async function resourceLifecycle(ctx) {
    const p = await tab(ctx)
    const startCount = await p.locator('#total').textContent()
    await p.route('**/view.js', async (route) => {
      const r = await route.fetch()
      await route.fulfill({
        response: r,
        body: (await r.text()).replace(
          'renderer.setAnimationLoop(animate);',
          `window.observeGrid = () => ({ grid: toys.grid, shot, draw: () => renderer.render(world,cam) });
          window.renderState=()=>({...renderer.info.memory,programs:renderer.info.programs.length,alive:!renderer.getContext().isContextLost()});renderer.setAnimationLoop(animate);`,
        ),
      })
    })
    await p.reload()
    await click(p, 'Пауза')
    result.samples = await p.evaluate(async () => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
      const press = (s) => document.querySelector(s).click()
      const samples = []
      for (let i = 0; i < 16; i++) {
        press('[data-tab="1"]')
        press('[aria-label="Гусь"]')
        await frame()
        press('[data-do="delete"]')
        await frame()
        if ([0, 2, 7, 15].includes(i)) samples.push(renderState())
      }
      return samples
    })
    await click(p, 'Графика')
    for (const n of [2, 0, 1, 2, 0, 1]) await p.selectOption('#quality', { index: n })
    await p.keyboard.press('Escape')
    await p.reload()
    await click(p, 'Графика')
    check('Сохранение графики', (await p.locator('#quality').evaluate((el) => el.selectedIndex)) === 1)
    await p.keyboard.press('Escape')
    const last = result.samples.at(-1),
      early = result.samples[1]
    check(
      'Ресурсы',
      last.alive &&
        last.geometries === early.geometries &&
        last.textures === early.textures &&
        last.programs === early.programs,
    )
    await click(p, 'Ракурсы и сетка')
    await click(p, 'Вид сверху · сетка 25 см')
    const gridSkipped = await p.evaluate(() => {
      const { grid, shot, draw } = observeGrid()
      const original = grid.onBeforeRender
      let draws = 0
      grid.onBeforeRender = () => draws++
      try {
        const png = shot('image/png', 320)
        const clean = png.startsWith('data:image/png;base64,') && draws === 0 && grid.visible
        draw()
        return clean && draws > 0
      } finally {
        grid.onBeforeRender = original
      }
    })
    check('Сетка видна на экране и исключена из PNG', gridSkipped)
    const hasLoss = await p.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      const ext = gl.getExtension('WEBGL_lose_context')
      if (!ext) return false
      ext.loseContext()
      return true
    })
    if (hasLoss) {
      await p.getByText('3D временно недоступно', { exact: true }).waitFor()
      await p.locator('[data-do=safe]').click()
      await p.waitForURL(/safe=1/)
      await p.locator('[data-tab]').first().waitFor()
      check('Перезапуск WebGL', (await p.locator('#total').textContent()) === startCount)
    }
  }
  for (const run of [windowsAndFallback, resourceLifecycle]) {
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
