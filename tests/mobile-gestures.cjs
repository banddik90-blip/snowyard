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
  const center = [206, 430],
    side = [263, 439]
  const focus = async () => {
    await tap('#rail [data-do=list]')
    await tap('[data-object="0"]')
    await tap('#editor [data-do=fold]')
  }
  try {
    await p.goto(page.url().split(/[?#]/)[0])
    await tap('#enterYard')
    await tap('#brand')
    await tap('[data-do=new]')
    await tap('[data-do=firstSnow]')
    await tap('#editor [data-do=look]')
    await tap('#editor [data-do=close]')
    await tap('[data-tab="1"]')
    await send('Start', center)
    await send('Move', side)
    await send('Cancel')
    check(await p.locator('#palette').isVisible(), 'Жест закрыл прежнюю палитру')
    await tap('#palette [data-do=close]')
    await focus()
    await tap('#editor [data-do=fold]')
    await tap('[data-mode=scale]')
    const range = p.locator('[data-value=sx]')
    await range.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await range.boundingBox()
    const start = [x + width * 0.35, y + height / 2]
    await send('Start', start)
    await send('Move', [x + width * 0.8, y + height / 2])
    await send('Cancel')
    check((await range.inputValue()) === '100', 'Отмена движения ползунка')
    await send('Start', start)
    await send('Move', [x + width * 0.8, y + height / 2])
    await send('Start', [x + width * 0.8, y + height / 2], center)
    await send('End')
    check((await range.inputValue()) === '100', 'Второй палец при изменении размера')
    await send('Start', [x + width * 0.8, y + height / 2])
    await send('Move', [x + width * 0.8, y + height / 2 - 80])
    await send('End')
    check((await range.inputValue()) === '100', 'Вертикальная прокрутка над ползунком')
    await tap('#editor [data-do=close]')
    const original = (await link()).items[0]
    await focus()
    await send('Start', center)
    await send('Move', side)
    await send('Cancel')
    check(
      JSON.stringify((await link()).items[0]) === JSON.stringify(original),
      'Прерванный жест изменил героя',
    )
    await focus()
    await send('Start', center)
    await send('Move', side)
    await send('Start', side, [130, 430])
    await send('Move', [320, 421], [90, 447])
    // Release at rest so this is a drag, not a browser fling.
    await p.waitForTimeout(160)
    await send('End')
    check(JSON.stringify((await link()).items[0]) === JSON.stringify(original), 'Второй палец сдвинул героя')
    await focus()
    await send('Start', center)
    await send('Move', side)
    // Release at rest so this is a drag, not a browser fling.
    await p.waitForTimeout(160)
    await send('End')
    check((await link()).items[0].x !== original.x, 'Перенос пальцем')
    await tap('[data-do=undo]')
    await focus()
    await tap('#editor [data-do=fold]')
    await tap('[data-mode=rotate]')
    await tap('#editor [data-do=fold]')
    await send('Start', center)
    await send('Move', side)
    // Release at rest so this is a drag, not a browser fling.
    await p.waitForTimeout(160)
    await send('End')
    const turned = (await link()).items[0]
    check(turned.yaw !== original.yaw && turned.x === original.x, 'Поворот пальцем без переноса')
    await p.locator('[data-do=help]').click()
    check((await p.innerText('.mouseKeys')).includes('Колёсико'), 'Мышь после касания')
    await tap('#modal [data-do=dismiss]')
    await tap('[data-do=help]')
    check((await p.innerText('.mouseKeys')).includes('Два пальца'), 'Касание после мыши')
    check(!errors.length, errors.join(', '))
  } finally {
    await ctx.close()
  }
}
