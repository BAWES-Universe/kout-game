// Exercise Play now on both builds. Only the browser's solo seed is fixed.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { createGame, defaults, replay, isHamam } from '../src/game/rules.ts'
import { installAudioTap, record } from './record.mjs'

const before = process.argv.includes('--before')
const phase = before ? 'before' : 'after'
const outDir = before ? 'artifacts/hamam/before' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function capture(lane, players) {
  const lang = lane.slice(0, 2)
  const mobile = lane.endsWith('phone')
  const dir = join(process.env.EVIDENCE || 'artifacts/hamam/review', phase, lane)
  const scratch = join('artifacts/hamam', phase + '-' + lane)
  await mkdir(dir, { recursive: true })
  await mkdir(scratch, { recursive: true })
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    const seed = (players === 4 ? '1f54' : 'cd').padStart(64, '0')
    const opts = { ...defaults, players, timer: 0 }
    const game = before ? replay(opts, seed, []) : createGame(opts, seed)
    assert.equal(game.turn, 0)
    assert.equal(game.hands.some(isHamam), before)
    await page.addInitScript(installAudioTap)
    await page.addInitScript(
      ({ lang, seed }) => {
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
        localStorage.setItem('kout:ui-language', lang)
        const random = crypto.getRandomValues.bind(crypto)
        crypto.getRandomValues = (bytes) =>
          bytes instanceof Uint8Array && bytes.length === 32
            ? bytes.map((_, i) => parseInt(seed.slice(i * 2, i * 2 + 2), 16))
            : random(bytes)
      },
      { lang, seed },
    )
    await page.goto(url)
    const cdp = await page.context().newCDPSession(page)
    async function still(label) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 90 })
      await writeFile(join(dir, label + '.webp'), Buffer.from(data, 'base64'))
    }
    await page.locator(`[data-mode="${players}"]`).click()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    const label = 'bo' + players
    const finish = await record(page, scratch, join(dir, label + '.mp4'))
    const start = await page.evaluate(() => Date.now())
    await page.locator('#lobby [data-do=quick]').click()
    if (!before) {
      const banner = page.locator('#actions.hamam')
      await banner.waitFor()
      await page.waitForTimeout(930)
      assert.equal(await page.locator('[data-card], [data-bid]').count(), 0)
      const copy = await banner.innerText()
      assert.match(copy, lang === 'ar' ? /حمام!/ : /Hamam!/)
      assert.doesNotMatch(copy, lang === 'ar' ? /[a-z]/i : /\p{Script=Arabic}/u)
      if (players === 6) assert.match(copy, /×2/)
      await still(label + '-hamam')
    }
    await page.locator('[data-bid="5"]').waitFor()
    await page.waitForTimeout(1520)
    const cards = await page.locator('#hand .card').evaluateAll((els) => els.map((el) => el.dataset.card))
    assert.deepEqual(cards.sort(), [...game.hands[0]].sort())
    await still(label)
    await page.waitForTimeout(200)
    await finish(start)
    if (players === 4) {
      await page.locator('#topbar [data-do=menu]').click()
      await page.locator('#dialog [data-do=rules]').click()
      const last = page.locator('#dialog details').last()
      if (!before) {
        await last.locator('summary').click()
        assert.match(await last.innerText(), lang === 'ar' ? /حمام/ : /Hamam/)
      }
      await last.evaluate((el) => el.scrollIntoView({ block: 'end' }))
      await page.waitForTimeout(420)
      await still('rules')
    }
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

try {
  for (const lane of lanes) {
    for (const players of [4, 6]) await capture(lane, players)
  }
} finally {
  await browser.close()
  await server.close()
}
