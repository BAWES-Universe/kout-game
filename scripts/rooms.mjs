import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Exercise the built website and its same-origin /stdb proxy. No SDK calls,
// injected state, fixed deck, or access to either player's storage.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const errors = []

async function player(browser, phone) {
  const context = await browser.newContext({
    locale: phone ? 'ar-KW' : 'en-US',
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}

async function hand(page) {
  await page.locator('#hand [data-card]').nth(8).waitFor()
  return page.locator('#hand [data-card]').evaluateAll((cards) => cards.map((c) => c.dataset.card))
}

async function join(host, guest) {
  await host.goto(url)
  await host.locator('html[dir=rtl] #lobby [data-do=language]').click()
  await host.locator('html[lang=en] #lobby [data-do=invite]').click()
  await host.locator('#name').fill('Mubarak')
  await host.locator('[data-do=welcome]').click()
  await host.locator('[data-players="4"]').click()
  assert.equal(await host.locator('[data-key=difficulty]').inputValue(), 'hard')
  await host.locator('#name').fill('Mubarak')
  await host.locator('[data-do=create]').click()
  await host.getByText('1 / 4 seats taken').waitFor()
  const invite = await host.locator('#link').inputValue()
  const code = await host.locator('.room-code').innerText()
  assert.equal(new URL(invite).searchParams.get('room'), code)
  assert.match(code, /^[2-9A-HJ-NP-Z]{5}$/)
  await host.locator('#dialog .invite-qr').waitFor()
  await host.locator('#dialog [data-do=start-table]').waitFor()
  assert.equal(await host.locator('#hand [data-card]').count(), 0)

  await guest.goto(invite)
  // Reproduce the collision for every randomly suggested guest name.
  const typed = await guest.locator('#name').getAttribute('placeholder')
  assert.ok(typed)
  await guest.locator('#name').fill(typed)
  await guest.locator('[data-do=link-language]').tap()
  assert.equal(await guest.locator('#name').inputValue(), typed)
  await guest.locator('[data-avatar="0"]').tap()
  await guest.locator('[data-avatar="6"]').tap()
  await guest.locator('[data-do=link-language]').tap()
  assert.equal(await guest.locator('#name').inputValue(), typed)
  await guest.locator('#name').fill('فاطمة')
  await guest.locator('[data-avatar="6"]').tap()
  for (const lang of ['en', 'ar']) {
    await guest.locator('[data-do=link-language]').tap()
    assert.equal(await guest.locator('html').getAttribute('lang'), lang)
    assert.equal(await guest.locator('#name').inputValue(), 'فاطمة')
    assert.equal(await guest.locator('[data-avatar="6"]').getAttribute('aria-pressed'), 'true')
  }
  await guest.locator('[data-do=welcome]').tap()
  await host.getByText('2 / 4 seats taken').waitFor()
  await guest.locator('#dialog [data-sit="2"]:enabled').tap()
  await guest.locator('#dialog [data-sit="1"]:enabled').tap()
  await guest.locator('#dialog [data-sit="2"]:enabled').waitFor()
  assert.equal(await guest.locator('#dialog [data-do=start-table]:enabled').count(), 0)
  for (const page of [host, guest]) {
    assert.equal(await page.locator('#hand [data-card], [data-bid]:enabled').count(), 0)
  }
  await host.locator('#dialog [data-do=start-table]').click()
  await guest.locator('html[lang=ar][dir=rtl] .seat.p0[data-seat="1"] .frame').waitFor()
  await guest.locator('.seat[data-seat="0"]').getByText('Mubarak').waitFor()
  assert.doesNotMatch(await host.locator('.seat.p1 .frame').getAttribute('title'), /Bot/)
  const hostHand = await hand(host)
  const guestHand = await hand(guest)
  assert.equal(new Set([...hostHand, ...guestHand]).size, 18)
  console.log('✓ Guest moved seats. Only the host started play, dealing two distinct nine-card hands.')

  await guest.reload()
  await guest.locator('.seat.p0[data-seat="1"] .frame').waitFor()
  assert.deepEqual(await hand(guest), guestHand)
  assert.deepEqual(await hand(host), hostHand)
  // A persisted pageshow replaces a frozen socket with a new one using
  // exactly the same identity, without accepting a new seat or dealing.
  const socket = guest.waitForEvent('websocket')
  await guest.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await socket
  await guest.locator('#dialog').waitFor({ state: 'hidden' })
  assert.deepEqual(await hand(guest), guestHand)
  await guest.locator('[data-do=react]').tap()
  await guest.locator('[data-react="3"]').tap()
  await Promise.all(
    [host, guest].map((page) =>
      page.locator('[data-seat="1"] .talk div').filter({ hasText: '☕' }).waitFor(),
    ),
  )
  console.log('✓ Reload preserved the seat and cards. Both players saw the guest’s reaction.')
}

async function humanTurn(pages) {
  // Bot bids and the first dealer vary on every real deal.
  return Promise.race(
    pages.map(async (page) => {
      await page.locator('[data-bid]:enabled, [data-trump], .card.playable').first().waitFor()
      return page
    }),
  )
}

async function playCard(page, phone) {
  // Use an exposed edge of the fan, since another card can cover the centre.
  const point = await page.evaluate(() => {
    for (const card of document.querySelectorAll('.card.playable')) {
      const box = card.getBoundingClientRect()
      for (const offset of [0.2, 0.3, 0.1, 0.5, 0.7]) {
        const x = box.left + offset * box.width
        const y = box.top + 0.5 * box.height
        if (card.contains(document.elementFromPoint(x, y)))
          return { x, y, id: card.dataset.card, face: card.querySelector('img').src }
      }
    }
  })
  assert.ok(point, 'The active player must have a reachable card')
  if (phone) await page.touchscreen.tap(point.x, point.y)
  else await page.mouse.click(point.x, point.y)
  await page.locator('#hand [data-card="' + point.id + '"]').waitFor({ state: 'detached' })
  return point.face
}

async function scorecard(page) {
  await page.locator(':is(#topbar, .result) [data-do=scores]:visible').click()
  const history = page.locator('#dialog details:has(ol)')
  await history.locator('summary').click()
  const cards = history.locator('li:first-child img')
  await cards.nth(3).waitFor()
  const trick = await cards.evaluateAll((imgs) =>
    imgs.map((img) => ({
      // Alt text follows the player's language. The card face must be identical.
      card: img.src,
      won: img.classList.contains('took'),
    })),
  )
  await page.locator('#dialog details:has(code) summary').click()
  const commitment = await page.locator('#dialog code').innerText()
  assert.match(commitment, /^[a-f0-9]{64}$/)
  return { trick, commitment }
}

async function firstTrick(host, guest) {
  const pages = [host, guest]
  const played = new Map()
  while (played.size < 2) {
    const actor = await humanTurn(pages)
    const button = actor.locator('[data-bid]:enabled, [data-trump]').first()
    if (await button.count()) {
      const kind = (await button.getAttribute('data-bid')) === null ? 'trump' : 'bid'
      const bawan = actor.locator('[data-bid="9"]:enabled')
      const choice = (await bawan.count()) ? bawan : button
      if (actor === guest) await choice.tap()
      else await choice.click()
      await actor
        .locator('[data-' + kind + ']:enabled')
        .first()
        .waitFor({ state: 'hidden' })
    } else {
      assert.ok(!played.has(actor))
      played.set(actor, await playCard(actor, actor === guest))
    }
  }
  // A failed call for all nine settles on the first lost set. Either a player
  // can act again or both browsers must see the same completed deal.
  const done = await Promise.race(
    pages.map(async (page) => {
      await page.locator('.card.playable, #actions.round, #actions.end').first().waitFor()
      return (await page.locator('#actions.round, #actions.end').count()) > 0
    }),
  )
  if (done) await Promise.all(pages.map((page) => page.locator('#actions.round, #actions.end').waitFor()))
  const [first, second] = await Promise.all(pages.map(scorecard))
  assert.deepEqual(first, second)
  assert.equal(first.trick.length, 4)
  assert.equal(first.trick.filter((c) => c.won).length, 1)
  for (const id of played.values()) assert.ok(first.trick.some((c) => c.card === id))
  console.log('✓ Both scoreboards agree on the commitment, card order and trick winner.')
}

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const host = await player(browser, false)
  const guest = await player(browser, true)
  await join(host, guest)
  await firstTrick(host, guest)
  await Promise.all([host.close(), guest.close()])
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
