// Compare the default selection and first bot call on two real builds.
// Each build uses its own local SpacetimeDB server through Vite's /stdb proxy.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { installAudioTap, record } from './record.mjs'

const before = process.argv.includes('--before')
const phase = before ? 'before' : 'after'
const level = before ? 'normal' : 'hard'
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
const only = process.env.ONLY
if (only) assert(['solo', 'private'].includes(only))
const root = join(process.env.EVIDENCE || 'artifacts/ustad/review', phase)
const host = await preview({ root: process.env.GALLERY_ROOT, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + host.httpServer.address().port
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function capture(lane, friends) {
  const lang = lane.slice(0, 2)
  const mobile = lane.endsWith('phone')
  const label = friends ? 'private' : 'solo'
  const dir = join(root, lane)
  const scratch = join('artifacts/ustad', phase + '-' + lane)
  await mkdir(dir, { recursive: true })
  await mkdir(scratch, { recursive: true })
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.addInitScript(installAudioTap)
    await page.addInitScript((lang) => {
      localStorage.setItem('kout:ready', 'true')
      localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
      localStorage.setItem('kout:ui-language', lang)
    }, lang)
    await page.goto(url)
    const cdp = await page.context().newCDPSession(page)
    const find = (selector) => page.locator(selector)
    const tap = (selector) => (mobile ? find(selector).tap() : find(selector).click())
    async function still(suffix) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 89 })
      await writeFile(join(dir, label + '-' + suffix + '.webp'), Buffer.from(data, 'base64'))
    }
    await tap(friends ? '#lobby [data-do=invite]' : '#lobby [data-do=new]')
    if (friends) await tap('#dialog [data-players="6"]')
    const choice = find('#dialog [data-key=difficulty]')
    assert.equal(await choice.inputValue(), level)
    const text = lang === 'ar' ? ['عادي', 'قوي'] : ['Regular', 'Expert']
    assert.equal(await choice.locator('option:checked').textContent(), text[before ? 0 : 1])
    await page.mouse.move(1, 1)
    await page.waitForTimeout(700)
    await still('settings')
    const finish = await record(page, scratch, join(dir, label + '.mp4'))
    const start = await page.evaluate(() => Date.now())
    await page.waitForTimeout(720)
    if (friends) {
      await tap('#dialog [data-do=create]')
      await find('#dialog [data-do=start-table]').waitFor()
      await page.waitForTimeout(900)
      await tap('#dialog [data-do=start-table]')
    } else {
      await tap('#dialog [data-do=solo]')
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('kout.solo.v6')).options.difficulty),
        level,
      )
    }
    await find('#hand .card').nth(8).waitFor()
    await page.mouse.move(1, 1)
    await page.waitForTimeout(1550)
    if (await find('#actions [data-bid="0"]:enabled').count()) await tap('#actions [data-bid="0"]')
    await find('#seats .seat:not(.p0) .call').first().waitFor()
    await page.waitForTimeout(420)
    await still('table')
    await page.waitForTimeout(740)
    await finish(start)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

try {
  for (const lane of lanes) {
    assert.match(lane, /^(ar|en)-(phone|desktop)$/)
    if (only !== 'private') await capture(lane, false)
    if (only !== 'solo') await capture(lane, true)
  }
} finally {
  await browser.close()
  await host.close()
}
