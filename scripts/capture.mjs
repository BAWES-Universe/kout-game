import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { installAudioTap, record } from './record.mjs'

const out = process.env.EVIDENCE || 'artifacts/visual'
await mkdir(out, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const scratch = await mkdtemp(join(out, '.capture-'))

// A card's centre is often hidden under its neighbour. Find an exposed part
// of a legal card and use the same physical click or touch as a player.
async function play(page, mobile) {
  await page.locator('.card.playable').first().waitFor()
  await page.waitForTimeout(630)
  const point = await page.evaluate(() => {
    for (const card of document.querySelectorAll('.card.playable')) {
      const { left, top, width, height } = card.getBoundingClientRect()
      for (const dx of [.25, .4, .15, .5, .65, .8]) {
        for (const dy of [.4, .55, .25, .7]) {
          const x = left + dx * width, y = top + dy * height
          if (card.contains(document.elementFromPoint(x, y))) return { x, y }
        }
      }
    }
  })
  assert(point, 'No legal card reachable through the fan')
  if (mobile) await page.touchscreen.tap(point.x, point.y)
  else {
    await page.mouse.click(point.x, point.y)
    await page.mouse.move(1, 1)
  }
}

async function capture(browser, name, mobile, ar) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const players = ar ? 6 : 4
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, locale: 'en-US', deviceScaleFactor: 1,
  })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => { errors.push(error.message); console.error(error) })
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
    })
    page.setDefaultTimeout(15000)
    const tap = selector => {
      const button = page.locator(selector).first()
      return mobile ? button.tap() : button.click()
    }
    const shot = async stage => {
      const path = join(out, `${name}-${stage}.png`)
      assert(await page.evaluate(() => Array.from(document.images)
        .every(img => img.complete && img.naturalWidth)), 'Missing card graphics')
      await page.screenshot({ path })
      console.log(path)
    }
    await page.addInitScript(installAudioTap)
    await page.goto(url)
    await page.locator('#hand .card').first().waitFor()
    if (ar) {
      await tap('[data-do=menu]')
      await tap('[data-do=language]')
      await tap('[data-do=close]')
      await page.locator('html[dir=rtl][lang=ar]').waitFor()
    }
    await tap('#topbar [data-do=new]:visible')
    await tap(`[data-players="${players}"]`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(500)
    const finish = await record(page, scratch, join(out, name + '.mp4'))
    await tap('[data-do=solo]')
    const start = await page.evaluate(() => Date.now())
    if (!mobile) await page.mouse.move(1, 1)
    await page.locator('#dialog').waitFor({ state: 'hidden' })
    await page.waitForTimeout(1550)
    assert.equal(await page.locator('.seat').count(), players)
    assert.equal(await page.locator('#hand .card').count(), 9)
    await page.locator('[data-bid]:enabled').first().waitFor()
    await page.waitForTimeout(540)
    await shot('bid')
    await page.waitForTimeout(440)
    const pass = '[data-bid="0"]:enabled'
    await tap(await page.locator(pass).count() ? pass : '[data-bid]:enabled')
    await page.locator('[data-trump], #actions.play').first().waitFor()
    if (await page.locator('[data-trump]').count()) {
      await page.waitForTimeout(800)
      await tap('[data-trump]')
    }
    let capturedTrick = false
    for (let trick = 0; trick < 2; trick++) {
      await play(page, mobile)
      await page.waitForFunction(() => {
        const pile = document.querySelector('#trick')
        return pile.querySelector('.taken') && !pile.getAnimations({ subtree: true }).length
      })
      assert.equal(await page.locator('#trick .played').count(), players)
      if (!capturedTrick) {
        await shot('play')
        // If the browser started collecting the trick while encoding the
        // screenshot, use the next trick for a second chance at a settled shot.
        capturedTrick = await page.locator('#trick').evaluate(pile =>
          Boolean(pile.querySelector('.taken')) && !pile.getAnimations({ subtree: true }).length)
      }
      await page.locator('#trick .taken').waitFor({ state: 'detached' })
    }
    assert.equal(await page.locator('#hand .card').count(), 7)
    await page.waitForTimeout(480)
    await finish(start)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  await capture(browser, 'desktop', false, false)
  await capture(browser, 'phone', true, false)
  await capture(browser, 'phone-ar', true, true)
} finally {
  await browser?.close()
  await server.close()
  await rm(scratch, { recursive: true, force: true })
}
