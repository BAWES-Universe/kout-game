import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Exercise the same production bundle, mobile touch controls and local server
// as the invite check. No access to SDK rows, browser storage or test logins.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const errors = []
const day = () => Math.floor((Date.now() + 3 * 3600000) / 86400000)

async function player(browser) {
  const page = await browser.newPage({
    locale: 'en-US',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}

const tap = (page, selector) => page.locator(selector).first().tap()
const close = (page) => tap(page, '#dialog [data-do=close]')
const loaded = (page) => page.locator('#dialog .career[data-ready=true][aria-busy=false]').waitFor()

async function identify(page, name) {
  await tap(page, '#dialog [data-avatar="2"]')
  await page.locator('#name').fill(name)
  await tap(page, '#dialog [data-do=welcome]')
}

async function opening(page) {
  await page.locator('[data-bid]:enabled').first().waitFor()
  assert.equal(await page.locator('#topbar [data-do=invite]').count(), 0)
  assert.equal(await page.locator('#hand [data-card]').count(), 9)
  const cards = await page
    .locator('#hand [data-card]')
    .evaluateAll((items) => items.map((el) => el.dataset.card))
  await tap(page, '#topbar [data-do=scores]')
  assert.match(await page.locator('#dialog .race').innerText(), /31/)
  await tap(page, '#dialog [data-section=audit] summary')
  const commitment = await page.locator('#dialog code').innerText()
  assert.match(commitment, /^[a-f0-9]{64}$/)
  await close(page)
  return { cards, commitment }
}

async function challenge(browser, page) {
  await page.goto(url)
  await page.locator('html[lang=ar][dir=rtl] #lobby').waitFor()
  // The wordmark's glint must never intercept the format switch in reduced motion.
  for (const mode of [6, 4]) {
    const selector = `#lobby [data-mode="${mode}"]`
    await tap(page, selector)
    assert.equal(await page.locator(selector).getAttribute('aria-pressed'), 'true')
  }
  await tap(page, '#lobby [data-do=ranked]')
  await identify(page, 'نورة')
  // Tap as soon as the server confirms whether this is a new challenge.
  await tap(page, '#dialog [data-do=start-ranked]')
  const first = await opening(page)
  const link = page.url()
  assert.ok(new URL(link).searchParams.has('room'))

  const other = await player(browser)
  await other.goto(link)
  await identify(other, 'ضيف')
  await other.locator('#dialog[data-id=error]').waitFor()
  assert.equal(await other.locator('#hand [data-card]').count(), 0)
  await other.close()

  await page.reload()
  assert.deepEqual(await opening(page), first)
  await tap(page, '#topbar [data-do=home]')
  await tap(page, '#lobby [data-do=leaders]')
  await loaded(page)
  await tap(page, '#dialog .cr-challenge [data-do=ranked]')
  const resume = page.locator('#dialog [data-do=start-ranked]:enabled')
  await resume.waitFor()
  assert.equal(await resume.getAttribute('data-match'), new URL(link).searchParams.get('room'))
  await tap(page, '#dialog [data-do=start-ranked]')
  assert.deepEqual(await opening(page), first)
  assert.equal(page.url(), link)
  console.log(
    '✓ Arabic first visit, closed challenge, reload and resume kept the same nine cards and commitment.',
  )
}

async function playCard(page) {
  await page.locator('.card.playable').first().waitFor()
  const point = await page.evaluate(() => {
    for (const card of document.querySelectorAll('.card.playable')) {
      const rect = card.getBoundingClientRect()
      for (const dx of [0.2, 0.35, 0.1, 0.5, 0.7]) {
        const x = rect.left + dx * rect.width
        const y = rect.top + 0.5 * rect.height
        if (card.contains(document.elementFromPoint(x, y))) return { x, y, id: card.dataset.card }
      }
    }
  })
  assert.ok(point, 'A playable card must have an exposed touch target')
  await page.touchscreen.tap(point.x, point.y)
  await page.locator('#hand [data-card="' + point.id + '"]').waitFor({ state: 'detached' })
}

async function play(page) {
  const pass = '[data-bid="0"]:enabled'
  await tap(page, (await page.locator(pass).count()) ? pass : '[data-bid]:enabled')
  await page.locator('[data-trump], #actions.play').first().waitFor()
  if (await page.locator('[data-trump]').count()) await tap(page, '[data-trump]')
  const result = page.locator('#actions.round .result, #actions.end .result')
  let played = 0
  while (played < 9) {
    await page.locator('.card.playable').or(result).first().waitFor()
    if (await result.isVisible()) break
    await playCard(page)
    played++
  }
  await result.waitFor()
  assert.ok(played > 0)
  // The scorebook must contain exactly the tricks played, even when a
  // failed all-nine call releases the rest of the hand after one trick.
  await tap(page, '#actions .result [data-do=scores]')
  await tap(page, '#dialog [data-section=tricks] summary')
  assert.equal(await page.locator('#dialog .trick-book li').count(), played)
  assert.equal(await page.locator('#dialog .trick-book img').count(), played * 4)
  await close(page)
  const award = result.locator('.career-reward')
  await award.waitFor()
  const gains = await award.locator('bdi').allTextContents()
  const xp = Number(gains[0])
  assert.ok([10, 15, 25].includes(xp))
  assert.equal(Number(gains[1] ?? 0), xp > 10 ? 10 : 0)
  await award.tap()
  await loaded(page)
  return xp
}

async function record(page, xp, date) {
  assert.equal(await page.locator('.cr-identity h3').innerText(), 'نورة')
  assert.equal(Number(await page.locator('.cr-meter progress').getAttribute('value')), xp)
  await tap(page, '#dialog nav [data-career=awards]')
  await page.locator('.cr-shelf > section.cr-open').first().waitFor()
  await tap(page, '#dialog nav [data-career=overall]')
  for (const section of ['overall', 'weekly', 'friends']) {
    if (section !== 'overall') await tap(page, '#dialog .cr-board-nav [data-career=' + section + ']')
    await page.locator('.cr-board-nav [data-career=' + section + '][aria-pressed=true]').waitFor()
    if (date === day()) {
      assert.equal(await page.locator('.cr-fives .cr-live').count(), 4)
      if (section !== 'friends') {
        const score = await page.locator('.cr-overview bdi').last().innerText()
        assert.equal(Number(score), xp > 10 ? 10 : 0)
      }
    }
    if (section === 'friends') assert.equal(await page.locator('.cr-ladder li').count(), 0)
  }
  await close(page)
}

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await player(browser)
  const date = day()
  await challenge(browser, page)
  const room = new URL(page.url()).searchParams.get('room')
  const xp = await play(page)
  await record(page, xp, date)
  const finished = await page.locator('#actions.end .result').isVisible()
  await tap(page, finished ? '#actions.end [data-do=home]' : '#topbar [data-do=home]')
  await tap(page, '#lobby [data-do=language]')
  await page.reload()
  await page.locator('html[lang=en][dir=ltr] #lobby').waitFor()
  await tap(page, '#lobby [data-do=career]')
  await loaded(page)
  await record(page, xp, date)
  // A first-deal sweep ends the match. Other outcomes leave this room
  // resumable without charging the next deal on a page refresh.
  await tap(page, '#lobby [data-do=ranked]')
  const action = page.locator('#dialog [data-do=start-ranked]:enabled')
  await action.waitFor()
  assert.equal(await action.getAttribute('data-match'), finished ? '' : room)
  console.log(
    '✓ A settled touch deal paid XP once. The same profile, badges and three boards survived a language switch and reload.',
  )
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
