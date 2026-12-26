async (page) => {
  const base = page.url().split('#')[0].split('?')[0]
  const ctx = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 1366, height: 768 } })
  const errors = [],
    result = {}
  function check(name, passed) {
    result[name] = !!passed
    if (!passed) errors.push(name)
  }
  async function tab() {
    const p = await ctx.newPage()
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base)
    if (await p.locator('#arrival').isVisible()) await p.locator('#enterYard').click()
    await p.locator('[data-tab]').first().waitFor({ state: 'attached' })
    return p
  }
  const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
  const read = (p) => p.evaluate(() => JSON.parse(localStorage['snowyard:gallery:2']))
  const current = (p) => p.evaluate(() => localStorage['snowyard:last:2'])
  try {
    const p = await tab()
    await p.route('**/view.js', async (route) => {
      const r = await route.fetch()
      await route.fulfill({
        response: r,
        body: (await r.text()).replace(
          'renderer.setAnimationLoop(animate);',
          'window.inspectHandle = () => { const v = proxy.position.clone().project(cam); return {axis:gizmo.axis, x:(1+v.x)*innerWidth/2, y:(1-v.y)*innerHeight/2} }; renderer.setAnimationLoop(animate);',
        ),
      })
    })
    await p.reload()
    await click(p, 'Мои дворы')
    await click(p, 'Новый двор')
    await click(p, 'Пауза')
    await click(p, 'Друзья')
    await click(p, 'Гусь')
    await click(p, 'Размер')
    const dims = async () => {
      const { sx, sy, sz } = (await read(p))[await current(p)].items[0]
      return [sx, sy, sz]
    }
    const slide = (k, v) =>
      p.locator('[data-value="' + k + '"]').evaluate((el, n) => {
        el.value = n
        for (const event of ['input', 'change']) el.dispatchEvent(new Event(event, { bubbles: true }))
      }, v)
    await slide('sx', 80)
    await slide('sy', 120)
    await slide('sz', 160)
    result.independent = await dims()
    await p.check('#linked')
    await slide('sz', 220)
    result.max = await dims()
    await slide('sx', 220)
    result.capped = await dims()
    await p.uncheck('#linked')
    await slide('sx', 80)
    await slide('sy', 120)
    await slide('sz', 160)
    await p.check('#linked')
    await click(p, 'Исходный размер')
    result.reset = await dims()
    await p.waitForTimeout(300)
    const center = await p.evaluate(() => inspectHandle())
    for (let d = 50; d > 15; d -= 3) {
      await p.mouse.move(center.x, center.y - d)
      if (await p.evaluate(() => inspectHandle().axis === 'Y')) break
    }
    const handle = await p.evaluate(() => inspectHandle().axis)
    if (handle !== 'Y') throw Error('Ось Y недоступна')
    await p.mouse.down()
    await p.mouse.move(center.x, center.y - 83, { steps: 8 })
    await p.mouse.up()
    result.drag = await dims()
    await click(p, 'Отменить')
    result.undo = await dims()
    await click(p, 'Повторить')
    result.redo = await dims()
    const equals = (actual, expected) => actual.every((v, i) => v === expected[i])
    check('Раздельно', equals(result.independent, [80, 120, 160]))
    check('Связанные оси', equals(result.max, [110, 165, 220]))
    check('Единый предел', equals(result.capped, result.max))
    check('Сброс', equals(result.reset, [100, 100, 100]))
    check('Ось Y', result.drag[1] > 100 && new Set(result.drag).size === 1)
    check('История', equals(result.undo, result.reset) && equals(result.redo, result.drag))
  } finally {
    await ctx.close()
  }
  if (errors.length) throw Error(JSON.stringify({ errors, result }))
  return result
}
