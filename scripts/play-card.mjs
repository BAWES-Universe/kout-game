import assert from 'node:assert/strict'

// A card's centre is often hidden under its neighbour. Find an exposed part
// of a legal card and use the same physical click or touch as a player.
export async function play(page, mobile, target) {
  await page.locator('.card.playable').first().waitFor()
  await page.waitForTimeout(630)
  const point = await page.evaluate((target) => {
    for (const card of document.querySelectorAll('.card.playable')) {
      if (target && target !== card.dataset.card) continue
      const { left, top, width, height } = card.getBoundingClientRect()
      for (const dx of [0.25, 0.4, 0.15, 0.5, 0.65, 0.8]) {
        for (const dy of [0.4, 0.55, 0.25, 0.7]) {
          const x = left + dx * width,
            y = top + dy * height
          if (card.contains(document.elementFromPoint(x, y))) return { x, y }
        }
      }
    }
  }, target)
  assert(point, 'No legal card reachable through the fan')
  if (mobile) await page.touchscreen.tap(point.x, point.y)
  else {
    await page.mouse.click(point.x, point.y)
    await page.mouse.move(1, 1)
  }
}
