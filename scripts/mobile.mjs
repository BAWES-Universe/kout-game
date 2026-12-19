// Against the built client only. Use the same replayable solo saves as the
// gallery, so no online account, database or production test hooks are needed.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { tsImport } from 'tsx/esm/api'
import { preview } from 'vite'
import { play } from './play-card.mjs'

const { createGame, defaults } = await tsImport('../src/game/rules.ts', import.meta.url)
const { opening, save: saveGame } = await tsImport('../tests/yikhees.ts', import.meta.url)
const dealer = await tsImport('../tests/dealer.ts', import.meta.url)
const { partnerAce } = await tsImport('../tests/optional.ts', import.meta.url)
const { practice } = await tsImport('./positions.mjs', import.meta.url)

async function handset(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })
  page.setDefaultTimeout(20000)
  const find = (selector) => page.locator(selector)
  const tap = (selector) => find(selector).tap()
  const cdp = browser.browserType() === chromium ? await page.context().newCDPSession(page) : null
  async function resume(name, tips = false) {
    const { save, card } = practice(name)
    await page.evaluate(
      (data) => localStorage.setItem('kout.solo.v6', data),
      JSON.stringify({ ...JSON.parse(save), tips }),
    )
    await page.reload()
    await tap('#lobby [data-do=resume]')
    await find('#hand .card').first().waitFor()
    return card
  }

  await page.goto(url)
  await tap('html[lang=ar][dir=rtl] #visitor')
  await tap('#dialog [data-avatar="2"]')
  const nickname = await find('#name').getAttribute('placeholder')
  assert.match(nickname, /^\p{Script=Arabic}[\p{Script=Arabic}\p{M}]*$/u)
  await tap('#dialog [data-do=welcome]')
  assert.equal(await find('#visitor bdi').textContent(), nickname)

  // Use actual CSS environment insets where the browser exposes emulation.
  await cdp?.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 47, bottom: 34, left: 0, right: 0 },
  })
  // Resume during three back-to-back void deals in reduced motion.
  const { options, seed, commitment } = createGame({ ...defaults, players: 6 }, '1d'.padStart(64, '0'))
  await page.evaluate(
    data => localStorage.setItem('kout.solo.v6', data),
    JSON.stringify({ options, seed, commitment, log: [], announcing: true }),
  )
  await page.reload()
  // WebKit can finish processing the tap after the entire sweep on a
  // busy runner. Observe the actual DOM insertion before sending that tap.
  await page.evaluate(() => {
    window.hamamAppearance = new Promise(resolve => {
      const observer = new MutationObserver(() => {
        const title = document.querySelector('#actions.hamam .hamam-title')
        if (!title) return
        observer.disconnect()
        resolve({
          title: title.textContent,
          controls: document.querySelectorAll('#hand .card, [data-bid]').length,
          animation: getComputedStyle(document.querySelector('.pigeon')).animationName,
        })
      })
      observer.observe(document.querySelector('#actions'), { childList: true })
      setTimeout(() => {
        observer.disconnect()
        resolve(null)
      }, 15000)
    })
  })
  await tap('#lobby [data-do=resume]')
  assert.deepEqual(await page.evaluate(() => window.hamamAppearance), {
    title: 'حمام!×3',
    controls: 0,
    animation: 'none',
  })
  await find('#hand .card').nth(8).waitFor()
  await tap('#topbar [data-do=menu]')
  await tap('#dialog [data-do=rules]')
  const hamam = find('#dialog details').last()
  await hamam.locator('summary').tap()
  assert.match(await hamam.innerText(), /ماكو نقاط/)
  const order = find('#dialog details').nth(-2)
  await order.locator('summary').tap()
  assert.match(await order.innerText(), /أول طلب حق الفريق المتقدّم/)
  const mode = dealer.modes[0]
  const behind = dealer.settle(dealer.opening(mode, mode.hold), 3)
  await page.evaluate(data => localStorage.setItem('kout.solo.v6', data), saveGame(behind))
  await page.reload()
  await tap('#lobby [data-do=resume]')
  await find('#actions.round .next-role[data-role=dealer][data-seat="3"]').waitFor()
  await find('#actions.round .next-role[data-role=first][data-seat="0"]').waitFor()
  await tap('#actions [data-do=next]')
  await find('#hand .card').nth(8).waitFor()
  await find('#seats .seat[data-seat="3"] .dealer').waitFor()
  await find('#seats .seat.active[data-seat="0"]').waitFor({ state: 'attached' })
  assert.match(await find('#actions .caption').innerText(), /أول طلب لك/)

  // Partner leads A♠, followed by 8♠. A real tap on a low club must
  // leave the joker in hand even though spades are Hokom.
  await page.evaluate(
    data => localStorage.setItem('kout.solo.v6', data),
    JSON.stringify({ ...JSON.parse(saveGame(partnerAce(4))), tips: true }),
  )
  await page.reload()
  await tap('#lobby [data-do=resume]')
  await find('[data-card="7C"].suggested').waitFor()
  assert.equal(await find('#hand .card.playable').count(), 5)
  assert.match(await find('.lesson').innerText(), /رفيجك ماكلها/)
  await play(page, true, '7C')
  await find('[data-value="7C"]').waitFor()
  assert.equal(await find('#hand [data-card=JR]').count(), 1)

  // Both jokers die on the last hand. Feedback survives reduced motion.
  const game = opening(6, 5)
  await page.evaluate(data => localStorage.setItem('kout.solo.v6', data), saveGame(game))
  await page.reload()
  await tap('#lobby [data-do=resume]')
  await find('[data-card=JR].playable').waitFor()
  assert.match(await find('#actions').innerText(), /بيخيس/)
  await tap('[data-card=JR]')
  const stamp = find('[data-value=JR].dead strong')
  await stamp.waitFor()
  assert.equal(await stamp.innerText(), 'خاس!')
  assert.equal(await stamp.evaluate(el => getComputedStyle(el).animationName), 'none')
  await find('[data-value=JB].dead strong').waitFor()
  await resume('trump', true)
  if (cdp) {
    assert((await find('#topbar .scores').boundingBox()).y >= 47)
    const button = await find('#tools .emote').boundingBox()
    assert(button.y + button.height <= 844 - 34)
  }
  const tip = find('.lesson .suit-label')
  assert.equal(await tip.textContent(), 'ديمن')
  assert(await tip.locator('svg.D').isVisible())
  await tap('[data-trump="D"]')
  await find('#topbar .contract .suit.D').waitFor()
  assert.deepEqual(await find('.scores .stake').allTextContents(), ['+6', '+12'])
  const cards = () => find('.card.playable').evaluateAll((els) => els.map((el) => el.dataset.card))
  const before = await cards()
  assert(before.length)
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })
  await tap('#topbar [data-do=scores]')
  await tap('#dialog [data-do=close]')
  assert.deepEqual(await cards(), before)
  await tap('#topbar [data-do=home]')
  await tap('#lobby [data-do=language]')
  assert.match(await find('html[lang=en][dir=ltr] #visitor bdi').textContent(), /^[A-Za-z]+$/)

  await cdp?.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } })
  await page.setViewportSize({ width: 320, height: 568 })
  const id = await resume('bawan')
  assert.deepEqual(await find('.scores .stake').allTextContents(), ['+36', '+18'])
  const card = find(`#hand .card.playable[data-card="${id}"]`)
  const rect = await card.boundingBox()
  const x = rect.x + rect.width / 2
  const y = rect.y + rect.height / 2
  // Interrupt an upward drag before release. Let the browser generate the
  // lostpointercapture event and check the same card can still be tapped.
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y - 85)
  await find('.card.dragging.ready').waitFor()
  await card.evaluate((el) =>
    el.addEventListener('pointermove', (e) => el.releasePointerCapture(e.pointerId), { once: true }),
  )
  await page.mouse.move(x, y - 115, { steps: 2 })
  await find('.card.dragging').waitFor({ state: 'detached' })
  await page.mouse.up()
  assert.deepEqual(await cards(), [id], 'Interrupted drag must not play the deciding card')
  await card.tap()
  await find('#actions.end .result[data-moment=bawan]').waitFor()
  assert.equal(await find('.result .us.earned strong').textContent(), '+36')
  const share = find('.result [data-do=share-moment]')
  const button = await share.boundingBox()
  assert(button.x >= 0 && button.x + button.width <= 320 && button.y >= 0 && button.y + button.height <= 568)
  await share.tap()
  await find('#share-card [data-download]:enabled').waitFor()
  const size = await find('#share-card [data-preview]').evaluate(async (img) => {
    await img.decode()
    return [img.naturalWidth, img.naturalHeight]
  })
  assert(size[0] >= 1000 && size[1] >= size[0])
  assert.equal(await find('#share-card input').inputValue(), url + '/')
  await tap('#share-card [data-dismiss]')
  await tap('.result [data-do=again]')
  await find('#hand .card').nth(8).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    browser.browserType().name(),
    '✓ Arabic onboarding, Hamam, dealer and first call, optional joker, Hokom, return, interrupted drag, Bawan and share',
  )
}

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
try {
  for (const type of process.env.CHROMIUM_PATH ? [chromium] : [chromium, webkit]) {
    const browser = await type.launch({ executablePath: process.env.CHROMIUM_PATH })
    try {
      await handset(browser, 'http://127.0.0.1:' + server.httpServer.address().port)
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
