// Play the same public actions up to the bot's turn in each production build.
// See docs/evidence/lamma for the baseline and capture commands.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { position, positions } from '../tests/lamma.ts'
import { installAudioTap, record } from './record.mjs'

const before = process.argv.includes('--before')
const phase = before ? 'before' : 'after'
const outDir = before ? 'artifacts/lamma/before' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const cases = [
  ['partner', 'easy', 'JR'],
  ['ace', 'hard', 'AC'],
  ['partnerSix', 'hard', 'JR'],
  ['aceSix', 'easy', 'AD'],
]

async function capture(lane, name, difficulty, oldCard) {
  const lang = lane.slice(0, 2)
  const mobile = lane.endsWith('phone')
  const dir = join(process.env.EVIDENCE || 'artifacts/lamma/review', phase, lane)
  const scratch = join('artifacts/lamma', phase + '-' + lane)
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
    const setup = positions[name]
    const { seed, log, options, commitment, trick } = position(setup, difficulty)
    const save = JSON.stringify({ seed, log, options, commitment })
    await page.addInitScript(installAudioTap)
    await page.addInitScript(
      ({ lang, save }) => {
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
        localStorage.setItem('kout:ui-language', lang)
        localStorage.setItem('kout.solo.v1', save)
      },
      { lang, save },
    )
    await page.goto(url)
    const cdp = await page.context().newCDPSession(page)
    await page.locator('#lobby [data-do=resume]').click()
    const finish = await record(page, scratch, join(dir, name + '.mp4'))
    const start = await page.evaluate(() => Date.now())
    const expected = before ? oldCard : setup.low
    await page.waitForFunction(
      (card) => document.querySelector('#trick [data-value="' + card + '"]'),
      expected,
    )
    await page.waitForTimeout(395)
    const actual = await page
      .locator('#trick .played')
      .evaluateAll((els) => els.map((el) => el.dataset.value))
    // In Bo 6 the fifth player can already be following the fourth card.
    assert.deepEqual(actual.slice(0, trick.length + 1), [...trick.map((play) => play.card), expected])
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 90 })
    await writeFile(join(dir, name + '.webp'), Buffer.from(data, 'base64'))
    await page.waitForTimeout(1000)
    await finish(start)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

try {
  for (const lane of lanes) {
    for (const args of cases) await capture(lane, ...args)
  }
} finally {
  await browser.close()
  await server.close()
}
