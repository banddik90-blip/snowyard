async (page) => {
  const base = page.url().split('#')[0].split('?')[0],
    ctx = await page
      .context()
      .browser()
      .newContext({
        viewport: { width: 1366, height: 768 },
        permissions: ['clipboard-read', 'clipboard-write'],
      })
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
  const link = () => p.getByLabel('Ссылка на двор').inputValue()
  const pdf = async (name) => {
    const dl = p.waitForEvent('download')
    await click('Скачать приглашение PDF')
    const d = await dl
    await d.saveAs('output/playwright/' + name + '.pdf')
  }
  try {
    await p.addInitScript(() => {
      // Keep the user's system clipboard untouched. Chrome still constructs the real ClipboardItem blobs.
      let data = []
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          write: async (items) => {
            data = items
          },
          writeText: async (text) => {
            data = [new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }) })]
          },
          read: async () => data,
          readText: async () => (await data[0].getType('text/plain')).text(),
        },
      })
    })
    await p.goto(base)
    await click('Открыть двор')
    await click('Поделиться')
    const plain = await link()
    check(plain.startsWith(base + '#v3-'), 'Совместимость v3')
    await p.getByLabel('Пожелание', { exact: true }).fill('Лёша, с праздником! <b>Ёлка</b> ❄')
    const url = await link()
    check(url !== plain, 'Пожелание входит в ссылку')
    await click('Скопировать приглашение')
    await p.getByText('Приглашение скопировано.', { exact: false }).waitFor()
    const rich = await p.evaluate(async () => {
      const [item] = await navigator.clipboard.read()
      const html = await (await item.getType('text/html')).text()
      const doc = new DOMParser().parseFromString(html, 'text/html')
      const a = doc.querySelector('a')
      return [a.href, a.textContent, await navigator.clipboard.readText()]
    })
    check(
      rich[0] === url && !rich[1].includes('github') && rich[2] === url,
      'Ссылка с названием и резервный текст',
    )
    await click('Markdown')
    await p.waitForFunction(async () => (await navigator.clipboard.readText()).startsWith('['))
    check((await p.evaluate(() => navigator.clipboard.readText())).endsWith('(' + url + ')'), 'Markdown')
    await pdf('winter-scene')
    const b = await ctx.newPage()
    await b.goto(url)
    check(
      (await b.locator('#giftNote').isVisible()) &&
        (await b.locator('#giftNote').innerText()).includes('<b>Ёлка</b>') &&
        (await b.locator('#giftNote b').count()) === 0,
      'Текст и гостевой режим',
    )
    await b.locator('[data-do=edit]').click()
    check(await b.locator('#giftNote').isHidden(), 'Своя копия без записки')
    await b.close()
    // A friend's very first visit may start with a shared scene, skipping the cover.
    const visitor = await page.context().browser().newContext()
    try {
      const guest = await visitor.newPage()
      await guest.goto(url)
      await guest.locator('[data-do=edit]').click()
      await guest.reload()
      await guest.locator('#canvas').waitFor()
      check(
        !new URL(guest.url()).hash && (await guest.locator('#arrival').isHidden()),
        'После копирования сразу открыт свой двор',
      )
    } finally {
      await visitor.close()
    }
    await p.bringToFront()
    await click('Скопировать снимок')
    await p.waitForFunction(async () => (await navigator.clipboard.read())[0].types.includes('image/png'))
    check(true, 'Кадр в буфере')
    await p.getByLabel('Пожелание', { exact: true }).fill('')
    await click('Конструктор')
    check((await link()) === base, 'Адрес без личной расстановки')
    await p.screenshot({ path: 'output/playwright/sendPanel.jpg', quality: 94 })
    await pdf('winter-invitation')
    await p.getByLabel('Пожелание', { exact: true }).fill('С праздником!')
    const guest = await ctx.newPage()
    try {
      await guest.goto(await link())
      const close = guest.locator('#giftNote button')
      check(
        await close.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el
        }),
        'Записка поверх интерфейса',
      )
      await close.click()
      check(await guest.locator('#giftNote').isHidden(), 'Закрытие записки')
    } finally {
      await guest.close()
    }
    await p.getByLabel('Пожелание', { exact: true }).fill('')
    await click('Мой двор')
    check((await link()) === plain, 'Возврат к двору')
    await p.getByRole('checkbox').check()
    check((await link()).startsWith(base + '?wallpaper=1#v3-'), 'Заставка')
  } finally {
    await ctx.close()
  }
  if (errs.length) throw Error(errs.join())
  return out
}
