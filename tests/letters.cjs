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
  const saved = () =>
    p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']])
  const shot = async (n) => {
    await p.waitForTimeout(500)
    await p.screenshot({ path: 'output/playwright/' + n + '.jpg', quality: 94 })
  }
  try {
    await p.goto(base)
    await p.locator('#coverMail').click()
    check((await p.locator('dialog[open]').innerText()).includes('Письмо 1'), 'Почта доступна')
    await shot('letterOne')
    await click('Выполнить')
    await click('Гусь')
    await click('Готово')
    await click('Зимняя почта')
    check(await p.locator('[data-prize="0"]').isEnabled(), 'Сердце истории')
    check((await p.locator('#modal').innerText()).includes('Завтра'), 'Следующее письмо завтра')
    await shot('letterWon')
    await p.locator('[data-prize="0"]').click()
    const scene = await saved()
    check(scene.items.at(-1).type === 12, 'Шар во дворе')
    await click('Готово')
    await click('Поделиться')
    const link = await p.locator('dialog input[readonly]').inputValue()
    await esc()
    await click('Отменить')
    check((await saved()).items.at(-1).type === 11, 'Отмена установки')
    await p.reload()
    await click('Зимняя почта')
    check(await p.locator('[data-prize="0"]').isEnabled(), 'Сохранение награды')
    await esc()
    await p.addInitScript(() => {
      const D = Date
      window.Date = class extends D {
        constructor(...a) {
          super(...(a.length ? a : [D.now() + 4 * 86400000]))
        }
        static now() {
          return D.now() + 4 * 86400000
        }
      }
    })
    await p.reload()
    await click('Зимняя почта')
    check((await p.locator('#modal').innerText()).includes('Письмо 2'), 'После пропущенных дней')
    await click('Выполнить')
    await p.locator('[data-pick="0"]').click()
    await click('Готово')
    await click('Зимняя почта')
    check(await p.locator('[data-prize="1"]').isEnabled(), 'Награда второго письма')
    const c = await page.context().browser().newContext()
    try {
      const b = await c.newPage()
      await b.goto(link)
      await b.locator('[data-do=edit]').click()
      const state = await b.evaluate(() => [
        JSON.parse(localStorage['snowyard:gallery:2'])[localStorage['snowyard:last:2']].items.at(-1).type,
        localStorage.getItem('snowyard:post:1'),
      ])
      check(state[0] === 12 && !state[1], 'Шар передаётся, достижения личные')
    } finally {
      await c.close()
    }
  } finally {
    await ctx.close()
  }
  if (errs.length) throw Error(errs.join())
  return out
}
