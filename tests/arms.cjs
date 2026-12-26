async (page) => {
  const ctx = await page.context().browser().newContext()
  try {
    const p = await ctx.newPage()
    await p.goto(page.url().split('#')[0])
    const result = await p.evaluate(async () => {
      const T = await import('./assets/three.js'),
        { model } = await import('./sculpt.js')
      const point = new T.Vector3()
      let samples = 0,
        hidden = 0,
        detached = 0
      for (const arm of [0, 1, 2, 3])
        for (const flip of [0, 1]) {
          const actor = model({ type: 0, hat: 5, face: 0, arm, flip, color: 4, wool: 4, extra: 0 })
          for (const [mood, throwing] of [
            ['walk'],
            ['greet'],
            ['scare'],
            ['treat'],
            ['walk', true],
            ['greet', true],
            ['scare', true],
            ['treat', true],
          ])
            for (let i = 0; i < 90; i++) {
              const phase = (i * Math.PI) / 45
              actor.animate(
                phase,
                1,
                phase,
                { mood, express: Math.sin(phase * 0.5), toss: throwing ? i / 90 : 0 },
                0.5
              )
              const torso = actor.p.getObjectByName('body')
              for (const k of [0, 1]) {
                const joint = actor.p.getObjectByName('arm' + k)
                const radius = (x, y, z) => {
                  point.set(x, y, z)
                  torso.worldToLocal(joint.localToWorld(point))
                  return Math.hypot(point.x / 0.647, (point.y - 0.659) / 0.607, point.z / 0.614)
                }
                if (radius(0, 0, 0) >= 1) detached++
                // Last visible length of twig just inside the cuff, including raised mittens.
                if (radius(k ? 0.402 : -0.402, k && arm === 2 ? 0.32 : 0.14, 0.024) < 1.02) hidden++
                samples++
              }
            }
          actor.release()
        }
      return { samples, hidden, detached }
    })
    if (result.hidden || result.detached) throw Error(JSON.stringify(result))
    return result
  } finally {
    await ctx.close()
  }
}
