async (page) => {
  const results = []
  for (const mobile of [false, true]) {
    const ctx = await page.context().browser().newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: mobile, hasTouch: mobile,
    })
    const p = await ctx.newPage(), errors = []
    p.setDefaultTimeout(12000)
    p.on('pageerror', e => errors.push(e.message))
    const press = async (target) => mobile ? target.tap() : target.click()
    const button = name => p.getByRole('button', { name, exact: true })
    const check = (v, label) => { if (!v) throw Error(label) }
    const shot = name => p.screenshot({
      path: 'output/playwright/flight-' + (mobile ? 'phone-' : 'desktop-') + name + '.jpg', quality: 92,
    })
    await p.route('**/view.js', async route => {
      const r = await route.fetch()
      await route.fulfill({
        response: r,
        body: (await r.text()).replace(
          'renderer.setAnimationLoop(animate);',
          `window.birdFrame = () => {
            const i = s.items.findIndex(q => q.type === 3);
            if (i < 0) return null;
            const a = actors[i], pos = a.base.position, p = motion.poses[i];
            return { x: pos.x, y: pos.y, z: pos.z, lift: p.lift, wing: a.base.getObjectByName('arm1').rotation.z,
              shadow: a.shadow.material.opacity, marks: marks.length, home: s.items[i], screen: screen(i) }
          }; renderer.setAnimationLoop(animate);`
        ),
      })
    })
    const frame = () => p.evaluate(() => window.birdFrame())
    try {
      await p.goto(page.url().split(/[?#]/)[0] + '?welcome=1')
      await press(p.locator('#enterYard'))
      await press(p.locator('#brand'))
      await press(p.locator('[data-do=new]'))
      await press(button('Друзья'))
      await press(button('Снегирь'))
      const radius = p.getByLabel('Полёт', { exact: true })
      check(await radius.inputValue() === '3', 'Полёт включён по умолчанию')
      await shot('card')
      await radius.selectOption('0')
      await press(button('Место'))
      check(await radius.inputValue() === '0', 'Радиус сохраняется между вкладками')
      await press(button('Готово'))
      const start = await frame()
      await p.waitForTimeout(300)
      check((await frame()).lift === 0, 'На месте')
      await press(p.locator('[data-do=list]:visible').first())
      await press(p.locator('[data-object="0"]'))
      await press(button('Взлететь'))
      check(await p.locator('#cameraPath').inputValue() === '3', 'Камера следует за снегирём')
      await p.waitForFunction(() => window.birdFrame()?.lift > 145)
      await press(button('Пауза'))
      const high = await frame()
      check(high.y > start.y + 1.4 && Math.hypot(high.x - start.x, high.z - start.z) > 0.1, 'Полёт в 3D')
      check(high.shadow < start.shadow && !high.marks && high.wing > 0.6, 'Тень, крылья и следы')
      const { width, height } = p.viewportSize()
      check(Math.abs(high.screen.x / width - 0.5) < 0.33 && Math.abs(high.screen.y / height - 0.5) < 0.33,
        'Снегирь в кадре')
      await shot('air')
      const paused = await frame()
      check(['x', 'y', 'z', 'wing'].every(k => high[k] === paused[k]), 'Пауза в полёте')
      const saved = await p.evaluate(() =>
        JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']].items[0])
      check(!saved.follow && saved.walk === 3 && saved.lift === 0 && saved.x === start.home.x && saved.z === start.home.z,
        'В галерее сохранена точка посадки')
      await press(button('Продолжить'))
      await p.waitForFunction(() => window.birdFrame().lift === 0, null, { timeout: 30000 })
      const landed = await frame()
      check(landed.y === start.y && landed.x === start.x && landed.z === start.z, 'Посадка')
      if (mobile) await p.touchscreen.tap(200, 320)
      else await p.mouse.move(355, 410)
      await press(p.locator('#watchBar [data-do=edit]'))
      await press(p.locator('[data-do=list]:visible').first())
      await press(p.locator('[data-object="0"]'))
      await radius.selectOption('1')
      await press(button('Готово'))
      await p.waitForFunction(() => window.birdFrame().lift > 55)
      check((await frame()).home.walk === 1, 'Полёт в редакторе после закрытия карточки')
      check(!errors.length, errors.join(', '))
      results.push({ mobile, height: high.lift, wing: high.wing })
    } catch (e) {
      throw Error([mobile ? 'Телефон' : 'Компьютер', errors.join(', '), e.message].join(' '))
    } finally {
      await ctx.close()
    }
  }
  return results
}
