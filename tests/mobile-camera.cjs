;async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 412, height: 860 },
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
  const touch = await ctx.newCDPSession(p)
  const send = (type, ...points) =>
    touch.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
    })
  const link = async () => {
    await tap('header [data-do=share]')
    await p.locator('#invite:visible').waitFor()
    const data = await p
      .locator('#invite input[readonly]')
      .evaluate((el) => Studio.unpack(new URL(el.value).hash))
    await tap('#modal [data-do=dismiss]')
    return data
  }
  try {
    await p.goto(page.url().split(/[?#]/)[0])
    await tap('#learnYard')
    await remember(2)
    await send('Start', [134, 300])
    await send('Move', [195, 324])
    await p.waitForTimeout(140)
    await send('End')
    await p.waitForSelector('#lesson[data-step="2"]')
    await send('Start', [122, 420], [300, 420])
    await send('Move', [70, 440], [350, 440])
    await p.waitForTimeout(140)
    await send('End')
    await p.waitForSelector('#lesson[data-step="3"]')
    await tap('#lesson [aria-label="Завершить обучение"]')
    async function remember(i) {
      await tap('#cameraRail [data-do=views]')
      await tap('[data-capture="' + i + '"]')
    }
    await tap('#cameraRail [data-do=front]')
    await remember(0)
    await send('Start', [120, 328], [260, 328])
    await send('Move', [118, 350], [324, 350])
    await p.waitForTimeout(140)
    await send('End')
    await remember(1)
    const [before, after, starter] = (await link()).shots
    const radius = (v) => Math.hypot(v[0] - v[3], v[1] - v[4], v[2] - v[5])
    check(radius(starter) < radius(before) * 0.7, 'Снеговик крупнее при первом входе, чем на общем плане')
    check(radius(after) < radius(before) * 0.85 && Math.abs(after[3] - before[3]) > 0.05, 'Масштаб и сдвиг')
    await tap('#cameraRail [data-do=front]')
    await tap('[data-tab="2"]')
    await tap('#brushToggle')
    await tap('[data-pick="0"]')
    const n = await p.innerText('#total')
    await send('Start', [190, 502])
    await send('Move', [230, 536])
    await send('Start', [230, 536], [142, 500])
    await send('End')
    check((await p.innerText('#total')) === n, 'Второе касание при работе кистью')
    await tap('#brushTools [data-do=close]')
    // Headless tabs stay visible. Simulate the OS signal at the document boundary.
    const hidden = (flag) =>
      p.evaluate((flag) => {
        if (flag) Object.defineProperty(document, 'hidden', { value: true, configurable: true })
        else delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
      }, flag)
    await tap('#rail [data-do=quality]')
    await tap('#showMeter')
    await tap('#modal [data-do=dismiss]')
    await p.waitForFunction(() => /^[1-9]/.test(document.querySelector('#meter').textContent))
    await p.evaluate(() => {
      window.updates = 0
      new MutationObserver(() => window.updates++).observe(document.querySelector('#meter'), {
        childList: true,
      })
    })
    await hidden(true)
    const paused = await p.evaluate(() => window.updates)
    await p.waitForTimeout(920)
    check((await p.evaluate(() => window.updates)) === paused, 'В фоне рендер не остановился')
    await hidden(false)
    await p.waitForFunction((n) => window.updates > n, paused)
    await tap('header [data-do=share]')
    const dl = p.waitForEvent('download')
    await tap('#invite [data-do=photo]')
    await (await dl).saveAs('output/playwright/phone.png')
    await tap('[data-home]')
    const pdf = p.waitForEvent('download')
    await tap('[data-pdf]')
    await (await pdf).saveAs('output/playwright/universal.pdf')
    check(!errors.length, errors.join(', '))
  } finally {
    await ctx.close()
  }
}
