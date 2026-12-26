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
  const touchCopy = async (selector) => {
    const text = await p.locator(selector).innerText()
    check(!/мыш|колёс|щёл|клик|Ctrl|Alt|Enter|F1|клавиш|Shift|компьют/i.test(text), text.slice(0, 200))
  }
  const fits = async (selector) => {
    check(
      await p.locator(selector).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      selector + ' шире экрана',
    )
  }
  try {
    await p.goto(page.url().split(/[?#]/)[0])
    await tap('#learnYard')
    for (let i = 0; i < 6; i++) {
      await touchCopy('#lesson')
      await tap('#lesson [data-next]')
    }
    await tap('[data-do=help]')
    await tap('[data-learn]')
    await tap('#lesson [data-next]')
    await tap('#lesson [data-next]')
    await tap('[data-tab="0"]')
    await tap('[data-pick="0"]')
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [412, 860],
      [860, 412],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(200)
      const box = await p.locator('#lesson[data-step="4"]').boundingBox()
      check(box && box.x >= 0 && box.x + box.width <= width, 'Урок обрезан ' + width)
    }
    await p.setViewportSize({ width: 360, height: 740 })
    await tap('[data-set=hat][data-val="1"]')
    await tap('#editor [data-do=close]')
    await tap('[data-do=setup]')
    await p.waitForSelector('#lesson[data-step="6"]')
    await tap('header [data-do=share]')
    check(await p.locator('#lesson').isHidden(), 'Последний шаг')
    await tap('#modal [data-do=dismiss]')
    await tap('[data-do=help]')
    await tap('#guide summary')
    await touchCopy('#guide')
    await tap('#modal [data-do=dismiss]')
    await tap('[data-do=setup]')
    await touchCopy('#editor')
    await tap('#editor [data-do=close]')
    await tap('#mailButton')
    await fits('#modal')
    await tap('[data-find]')
    await touchCopy('#hunt')
    for (let i = 0; i < 3; i++) {
      await tap('#hunt [data-hint]')
      await touchCopy('#hunt')
      // Test both an immediate tap and a pause to read the hint.
      if (i === 1) await p.waitForTimeout(1100)
      await p.touchscreen.tap(180, 370)
    }
    check((await p.innerText('#hunt')).includes('Салют'), 'Салют')
    await tap('[data-do=quitHunt]')
    await tap('[data-do=watch]')
    await tap('#watchBar [data-do=edit]')
    await tap('header [data-do=share]')
    await fits('#modal')
    await touchCopy('#invite')
    check(!errors.length, errors.join(', '))
  } finally {
    await ctx.close()
  }
}
