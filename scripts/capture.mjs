import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { moments, practice } from './positions.mjs'
import { installAudioTap, record } from './record.mjs'
import { saveCard } from './share-evidence.mjs'

const out = process.env.EVIDENCE || 'artifacts/visual'
await mkdir(out, { recursive: true })
const server = await preview({ root: process.env.GALLERY_ROOT, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const scratch = await mkdtemp(join(out, '.capture-'))
const compact = process.env.REEL === 'compact'

// A fresh English phone must still open in Arabic. Keep this deterministic
// language check outside the recordings, which use fresh random deals.
async function checkControls(browser) {
  const page = await browser.newPage({
    locale: 'en-US',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await page.goto(url)
    const toggle = page.locator('#lobby [data-do=language]')
    const quick = page.locator('#lobby [data-do=quick]')
    await page.locator('html[lang=ar][dir=rtl] #lobby [data-do=quick]').waitFor()
    assert.match(await quick.innerText(), /\p{Script=Arabic}/u)
    assert.equal(await toggle.innerText(), 'English')
    // Diwaniya stored a browser-derived language with no user action.
    await page.evaluate(() => localStorage.setItem('kout:language', 'en'))
    await page.reload()
    await page.locator('html[lang=ar][dir=rtl] #lobby [data-do=language]').waitFor()
    await toggle.tap()
    await page.locator('html[lang=en][dir=ltr] #lobby [data-do=quick]').waitFor()
    assert.match(await quick.innerText(), /Play/i)
    assert.equal(await toggle.innerText(), 'العربية')

    // This saved trump choice has all four suits in hand. A reload also
    // checks that the player's explicit language choice persists.
    await page.evaluate((save) => {
      localStorage.setItem('kout:ready', 'true')
      localStorage.setItem('kout.solo.v4', save)
    }, practice('trump').save)
    await page.reload()
    await page.locator('html[lang=en] #lobby [data-do=resume]').tap()
    await page.locator('#actions.trump').waitFor()
    for (const ar of [false, true]) {
      if (ar) {
        await page.locator('#topbar [data-do=menu]').tap()
        await page.locator('#dialog [data-do=language]').tap()
        await page.locator('html[lang=ar][dir=rtl] #dialog [data-do=close]').tap()
      }
      assert.equal(await page.locator('#actions [data-trump]').count(), 4)
      for (const [suit, rank, en, kw] of [
        ['S', 'Q', 'Spades', 'سبيت'],
        ['H', 'A', 'Hearts', 'حاس'],
        ['D', 'K', 'Diamonds', 'ديمن'],
        ['C', '7', 'Clubs', 'كلفس'],
      ]) {
        const label = ar ? kw : en
        const choice = page.locator('#actions [data-trump=' + suit + ']')
        const card = page.locator('#hand [data-card="' + rank + suit + '"] img')
        assert.equal(await choice.locator('small').innerText(), label)
        assert.equal(await choice.locator('svg.suit.' + suit).getAttribute('aria-label'), label)
        assert.equal(await card.getAttribute('alt'), rank + ' ' + label)
      }
    }
    // Chromium has no OS share sheet in CI. Stub the OS boundary in this
    // non-recorded smoke test only and verify the tap's activation survived.
    const { save, card } = practice('big')
    await page.evaluate((log) => localStorage.setItem('kout.solo.v4', log), save)
    await page.reload()
    await page.evaluate(() => {
      navigator.canShare = ({ files }) => files?.[0] instanceof File
      navigator.share = async ({ files, url }) => {
        window.receivedShare = [files[0].type, url, navigator.userActivation.isActive]
        throw new DOMException('Dismissed', 'AbortError')
      }
    })
    await page.locator('#lobby [data-do=resume]').tap()
    await play(page, true, card)
    await page.locator('.result [data-do=share-moment]').tap()
    await page.locator('#share-card [data-send]').tap()
    assert.deepEqual(await page.evaluate(() => window.receivedShare), ['image/png', url + '/', true])
    await page.locator('#share-card [data-dismiss]').tap()
    await page.locator('.result[data-moment=big] [data-do=next]').waitFor()
    const readResult = () =>
      page.locator('.result-score').evaluate((score) => ({
        text: score.textContent,
        save: localStorage.getItem('kout.solo.v4'),
      }))
    const before = await readResult()
    await page.locator('.result [data-do=replay-moment]').tap()
    assert.deepEqual(await readResult(), before, 'Replay must leave the score and saved deal untouched')
    assert.deepEqual(errors, [])
    console.log('✓ Arabic default, language switch, four suits, Web Share gesture and result replay.')
  } finally {
    await page.close()
  }
}

// A card's centre is often hidden under its neighbour. Find an exposed part
// of a legal card and use the same physical click or touch as a player.
async function play(page, mobile, target) {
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

async function capture(browser, name, mobile, ar) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const players = mobile === ar ? 6 : 4
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'en-US',
    deviceScaleFactor: 1,
  })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => {
      errors.push(error.message)
      console.error(error)
    })
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
    })
    page.setDefaultTimeout(15000)
    const tap = (selector) => {
      const button = page.locator(selector).first()
      return mobile ? button.tap() : button.click()
    }
    const shot = async (stage) => {
      const path = join(out, `${name}-${stage}.png`)
      assert(
        await page.evaluate(() =>
          Array.from(document.images).every((img) => img.complete && img.naturalWidth),
        ),
        'Missing card graphics',
      )
      if (!compact) {
        await page.screenshot({ path })
        console.log(path)
      }
    }
    await page.addInitScript(installAudioTap)
    await page.goto(url)
    await page.locator('html[lang=ar][dir=rtl] #lobby').waitFor()
    assert.equal(await page.locator('#hand .card').count(), 0)
    if (!ar) await tap('#lobby [data-do=language]')
    await page.locator(ar ? 'html[lang=ar][dir=rtl]' : 'html[lang=en][dir=ltr]').waitFor()
    await tap('[data-mode="' + players + '"]')
    if (!mobile) await page.mouse.move(1, 1)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(900)
    const finish = await record(page, scratch, join(out, name + '.mp4'))
    const start = await page.evaluate(() => Date.now())
    await shot('title')
    await page.waitForTimeout(1500)
    await tap('#lobby [data-do=quick]')
    await page.waitForTimeout(640)
    await tap('#dialog [data-avatar="2"]')
    await page.locator('#name').fill(ar ? 'نورة' : 'Noura')
    await page.locator('#name').blur()
    if (!ar) await tap('#with-tips')
    await page.waitForTimeout(800)
    await tap('#dialog [data-do=welcome]')
    if (!mobile) await page.mouse.move(1, 1)
    await page.locator('#dialog').waitFor({ state: 'hidden' })
    // A random Hamam opening hides every seat until the redeal finishes.
    await page.locator('#hand .card').first().waitFor({ state: 'attached' })
    await page.waitForFunction(() =>
      [...document.querySelectorAll('#hand .card')].every((card) =>
        card.getAnimations().every((animation) => animation.playState !== 'running'),
      ),
    )
    assert.equal(await page.locator('.seat').count(), players)
    assert.equal(await page.locator('#hand .card').count(), 9)
    await page.locator('[data-bid]:enabled').first().waitFor()
    await page.waitForTimeout(540)
    assert.equal(await page.locator('.lesson').count(), ar ? 1 : 0)
    await shot('bid')
    await page.waitForTimeout(440)
    const pass = '[data-bid="0"]:enabled'
    await tap((await page.locator(pass).count()) ? pass : '[data-bid]:enabled')
    await page.locator('[data-trump], #actions.play').first().waitFor()
    if (await page.locator('[data-trump]').count()) {
      await page.waitForTimeout(800)
      await tap('[data-trump]')
    }
    let capturedTrick = false
    let played = 0
    for (let trick = 0; trick < 2; trick++) {
      await play(page, mobile)
      played++
      await page.waitForFunction(() => {
        const pile = document.querySelector('#trick')
        return (
          pile.querySelector('.taken') &&
          !pile
            .getAnimations({ subtree: true })
            .some((a) => a.playState === 'running' && a.effect.getTiming().iterations !== Infinity)
        )
      })
      assert.equal(await page.locator('#trick .played').count(), players)
      if (!capturedTrick) {
        await shot('play')
        // If the browser started collecting the trick while encoding the
        // screenshot, use the next trick for a second chance at a settled shot.
        capturedTrick = await page
          .locator('#trick')
          .evaluate(
            (pile) => Boolean(pile.querySelector('.taken')) && !pile.getAnimations({ subtree: true }).length,
          )
      }
      await page.locator('#trick .taken').waitFor({ state: 'detached' })
      if (await page.locator('#actions.round, #actions.end').count()) break
    }
    const settled = await page.locator('#actions.round, #actions.end').count()
    if (!settled) assert.equal(await page.locator('#hand .card').count(), 9 - played)
    await page.waitForTimeout(settled ? 3100 : 480)
    await finish(start)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

// Same last play in every language and size. The game decides the result,
// animates it and mixes the stinger after the card leaves the player's hand.
async function finishGame(browser, name, mobile, ar, dir) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  page.setDefaultTimeout(15000)
  const tap = (selector) => (mobile ? page.locator(selector).tap() : page.locator(selector).click())
  try {
    const { save, card } = practice(name)
    await page.addInitScript(installAudioTap)
    await page.addInitScript(
      ({ lang, save }) => {
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
        localStorage.setItem('kout:avatar', '0')
        localStorage.setItem('kout:ui-language', lang)
        localStorage.setItem('kout.solo.v4', save)
      },
      { lang: ar ? 'ar' : 'en', save },
    )
    await page.goto(url)
    await tap('#lobby [data-do=resume]')
    await page.locator('.card.playable').first().waitFor()
    await page.mouse.move(1, 1)
    await page.waitForTimeout(1400)
    const finish = await record(page, scratch, join(dir, name + '.mp4'))
    const start = await page.evaluate(() => Date.now())
    await page.waitForTimeout(500)
    await play(page, mobile, card)
    await page.locator('#cloth.clinched #trick .taken').waitFor()
    const match = ['kout', 'bawan', 'win', 'loss', 'comeback'].includes(name)
    const lost = ['missed', 'double', 'break', 'loss'].includes(name)
    const result = page.locator(`#actions.${match ? 'end' : 'round'} .result.${lost ? 'lost' : 'won'}`)
    await result.waitFor()
    assert.equal(await result.getAttribute('data-moment'), moments[name])
    assert.equal(await page.locator('#hand .playable').count(), 0)
    const points = { five: 5, double: 10, big: 8, break: 16, made: 6, missed: 12 }
    if (points[name]) assert.equal(await result.locator('.earned strong').innerText(), '+' + points[name])
    const duration = {
      kout: 5600,
      bawan: 5000,
      win: 4400,
      comeback: 4200,
      loss: 3900,
      big: 3900,
      break: 3900,
    }
    await page.waitForTimeout(duration[name] ?? 2400)
    // Compact reels end on the score. The gallery captures the share sheet,
    // while CI also checks the download and QR after each special finish.
    const share = !compact && (name === 'kout' || name === 'bawan')
    if (share) {
      await tap('.result [data-do=share-moment]')
      await page.locator('#share-card [data-download]:enabled').waitFor()
      await page.waitForTimeout(1700)
    }
    await finish(start)
    if (share) await saveCard(page, tap, dir, name)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  await checkControls(browser)
  const selected = process.env.ONLY?.split(',')
  const openings = {
    'phone-ar': 'ar-phone',
    desktop: 'en-desktop',
    'desktop-ar': 'ar-desktop',
    phone: 'en-phone',
  }
  // The default CI run samples each scene once. LANES requests a full reel
  // per device/language, e.g. LANES=ar-phone,en-phone,ar-desktop,en-desktop.
  const scenes = {
    bawan: 'ar-phone',
    kout: 'en-desktop',
    comeback: 'ar-desktop',
    big: 'en-phone',
    break: 'ar-phone',
    win: 'en-desktop',
    loss: 'ar-phone',
    five: 'ar-phone',
    double: 'en-phone',
  }
  const lanes = process.env.LANES?.split(',')
  const allowed = lanes ? moments : { ...openings, ...moments }
  for (const name of selected ?? []) assert(Object.hasOwn(allowed, name), 'Unknown clip: ' + name)
  if (!lanes) {
    for (const [name, lane] of Object.entries(openings)) {
      if (!selected || selected.includes(name)) {
        await capture(browser, name, lane.endsWith('phone'), lane.startsWith('ar'))
      }
    }
  }
  for (const requested of lanes ?? [null]) {
    if (requested !== null) assert.match(requested, /^(ar|en)-(phone|desktop)$/)
    const dir = requested ? join(out, requested) : out
    await mkdir(dir, { recursive: true })
    for (const name of selected ?? Object.keys(scenes)) {
      if (Object.hasOwn(openings, name)) continue
      const lane = requested ?? scenes[name] ?? 'ar-phone'
      await finishGame(browser, name, lane.endsWith('phone'), lane.startsWith('ar'), dir)
    }
  }
} finally {
  await browser?.close()
  await server.close()
  await rm(scratch, { recursive: true, force: true })
}
