async (page) => {
  const ctx = await page
      .context()
      .browser()
      .newContext({ viewport: { width: 1280, height: 720 } }),
    p = await ctx.newPage(),
    out = [],
    errs = []
  const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
  const esc = () => p.keyboard.press('Escape')
  const shot = async (n) => p.screenshot({ path: 'output/playwright/' + n + '.jpg', quality: 94 })
  p.setDefaultTimeout(5800)
  p.on('pageerror', (e) => errs.push(e.message))
  try {
    await p.goto(page.url().split('#')[0].split('?')[0])
    await p.locator('#coverMail').click()
    await p.evaluate(() => {
      const k = 'snowyard:post:1',
        v = JSON.parse(localStorage[k])
      v.start -= 15
      localStorage[k] = JSON.stringify(v)
    })
    await p.reload()
    const cards = [
      'Гусь',
      0,
      'Снегирь',
      'Фонарь',
      'carrot',
      'Санки',
      'Снегопад',
      'Ёлочка',
      'name',
      'Сияние',
      'Подарок',
      'photo',
    ]
    for (const [i, key] of cards.entries()) {
      await click('Зимняя почта')
      if (!(await p.locator('#post article').innerText()).includes('Письмо ' + (i + 1) + ' '))
        throw Error('Нет главы ' + (i + 1))
      await click('Выполнить')
      if (key === 'carrot') {
        await p.mouse.click(700, 540)
        await esc()
      } else if (key === 'name') {
        await p.locator('#residentName').fill('Луна')
        await click('Готово')
      } else if (key === 'photo') {
        const dl = p.waitForEvent('download')
        await click('Скачать PNG')
        await dl
        await esc()
      } else {
        if (key === 0) await p.locator('[data-pick="0"]').click()
        else await click(key)
        await esc()
      }
      const done = await p.evaluate(() => JSON.parse(localStorage['snowyard:post:1']).done)
      if (done !== i + 1) throw Error('Прогресс ' + (i + 1) + ' = ' + done)
      out.push(done)
    }
    await click('Зимняя почта')
    if ((await p.locator('[data-prize]:enabled').count()) !== 12) throw Error('Неполная коллекция')
    await shot('collection12')
    await esc()
    await click('Мои дворы')
    await click('Новый двор')
    for (let j = 0; j < 12; j++) {
      await click('Зимняя почта')
      await p.locator('[data-prize="' + j + '"]').click()
      await click('Готово')
    }
    await click('Поделиться')
    const full = await p
      .locator('dialog input[readonly]')
      .evaluate((el) => Studio.unpack(new URL(el.value).hash))
    if (full.items.filter((q) => q.type === 12).length !== 12) throw Error('Шары не сохранились')
    await esc()
    await p.reload()
    await click('Предметы во дворе')
    if ((await p.locator('.objectRow').count()) !== 12) throw Error('Каталог')
    await esc()
    await p.mouse.move(640, 380)
    await p.mouse.wheel(0, -920)
    await p.waitForTimeout(740)
    await shot('ornaments12')
  } catch (e) {
    errs.push(e.message.slice(0, 320))
    await shot('mailbug')
  } finally {
    await ctx.close()
  }
  if (errs.length) throw Error(JSON.stringify({ errs, out }))
  return out
}
