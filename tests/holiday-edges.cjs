async (page) => {
  const base = page.url().split('#')[0].split('?')[0],
    ctx = await page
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
  p.setDefaultTimeout(5800)
  p.on('pageerror', (e) => errs.push(e.message))
  const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
  const esc = () => p.keyboard.press('Escape')
  const saved = () => p.evaluate(() => localStorage.getItem('snowyard:gallery:2'))
  try {
    await p.goto(base)
    await click('Открыть двор')
    const first = await saved()
    await click('Декор')
    await click('Кисть')
    await click('Снежки')
    await click('Ластик')
    await p.keyboard.press('F1')
    await click('Пройти обучение')
    check(await p.locator('#brushTools').isHidden(), 'Обучение отключило ластик')
    await click('Далее →')
    await click('Далее →')
    await click('Предметы во дворе')
    await p.locator('[data-object="0"]').click()
    check((await p.locator('#lesson').getAttribute('data-step')) === '3', 'Ёлка не снеговик')
    await esc()
    await esc()
    check((await saved()) === first, 'Обучение оставило двор')
    await click('Мои дворы')
    await click('Новый двор')
    await click('Зимняя почта')
    await p.evaluate(() => {
      const k = 'snowyard:post:1',
        v = JSON.parse(localStorage[k])
      v.start -= 10
      v.done = 3
      localStorage[k] = JSON.stringify(v)
    })
    await p.reload()
    await click('Декор')
    await click('Кисть')
    await click('Фонарь')
    await p.mouse.click(658, 435)
    await click('Готово')
    const done = () => p.evaluate(() => JSON.parse(localStorage['snowyard:post:1']).done)
    check((await done()) === 4, 'Установка кистью закрывает письмо')
    await p.evaluate(() => {
      const k = 'snowyard:post:1',
        v = JSON.parse(localStorage[k])
      v.done = 7
      localStorage[k] = JSON.stringify(v)
    })
    await click('Зимняя почта')
    check(await p.locator('[data-prize="6"]').isEnabled(), 'Сверка с обновлённым хранилищем')
    await p.locator('[data-prize="2"]').click()
    await click('Готово')
    await click('Поделиться')
    check(
      await p
        .locator('dialog input[readonly]')
        .evaluate((el) => Studio.unpack(new URL(el.value).hash).items.at(-1).label === 'Сосновый лес'),
      'Название шара по ссылке',
    )
    await esc()
    await click('Зимняя почта')
    await click('Найти звёзды')
    const find = async () => {
      await click('Подсказка')
      await p.keyboard.press('Enter')
    }
    await find()
    await p.evaluate(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) {
        if (k === 'snowyard:stars:1') throw new DOMException('Full', 'QuotaExceededError')
        set.call(this, k, v)
      }
    })
    await find()
    await find()
    const line = await p.locator('#hunt').innerText()
    check(line.includes('Салют открыт') && line.includes('до закрытия'), 'Временная победа при сбое записи')
    await esc()
    await click('Зимняя почта')
    check(await p.locator('[data-fire]').isVisible(), 'Повтор до закрытия страницы')
  } finally {
    await ctx.close()
  }
  if (errs.length) throw Error(errs.join())
  return out
}
