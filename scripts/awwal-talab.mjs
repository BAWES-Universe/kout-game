// Compare the same legal positions on the previous and current production builds.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { save } from '../tests/yikhees.ts'
import { modes, opening, settle } from '../tests/dealer.ts'
import { nextDealer } from '../src/game/rules.ts'
import { installAudioTap, record } from './record.mjs'

const before = process.argv.includes('--before')
const previous = before ? await import('../artifacts/talab/base/src/game/rules.ts') : null
const phase = before ? 'before' : 'after'
const outDir = before ? 'artifacts/talab/before' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function capture(lane, mode, scene) {
  const lang = lane.slice(0, 2)
  const mobile = lane.endsWith('phone')
  const dir = join(process.env.EVIDENCE || 'artifacts/talab/review', phase, lane)
  const scratch = join('artifacts/talab', phase + '-' + lane)
  await mkdir(dir, { recursive: true })
  await mkdir(scratch, { recursive: true })
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    const { players, old } = mode
    const g = settle(opening(mode, mode[scene]), scene === 'pass' ? -1 : players - 1)
    assert.equal(g.phase, 'round')
    // Identical first deal under each build's own commitment.
    const data = save(
      previous
        ? previous.replay(g.options, g.seed, g.log, previous.createGame(g.options, g.seed).commitment)
        : g,
    )
    const dealer = before ? (g.dealer + 1) % players : nextDealer(g)
    const first = (dealer + 1) % players
    const label = old ? 'old' : 'bo' + players
    await page.addInitScript(installAudioTap)
    await page.addInitScript(
      ({ lang, data, before }) => {
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
        localStorage.setItem('kout:ui-language', lang)
        localStorage.setItem(before ? 'kout.solo.v5' : 'kout.solo.v6', data)
      },
      { lang, data, before },
    )
    await page.goto(url)
    const cdp = await page.context().newCDPSession(page)
    const find = (selector) => page.locator(selector)
    const tap = (selector) => (mobile ? find(selector).tap() : find(selector).click())
    async function still(label) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 89 })
      await writeFile(join(dir, label + '.webp'), Buffer.from(data, 'base64'))
    }
    await tap('#lobby [data-do=resume]')
    await find('#actions.round .result').waitFor()
    await page.mouse.move(1, 1)
    await page.waitForTimeout(1650)
    if (!before) {
      for (const [role, seat] of [
        ['dealer', dealer],
        ['first', first],
      ]) {
        const chip = find(`.next-role[data-role=${role}][data-seat="${seat}"]`)
        assert.equal(await chip.count(), 1)
        assert.doesNotMatch(await chip.innerText(), lang === 'ar' ? /[a-z]/i : /\p{Script=Arabic}/u)
      }
    }
    await still(label + '-result')
    const finish = await record(page, scratch, join(dir, label + '.mp4'))
    const start = await page.evaluate(() => Date.now())
    await page.waitForTimeout(700)
    await tap('#actions [data-do=next]')
    await page.mouse.move(1, 1)
    await find('#hand .card')
      .nth(old ? 7 : 8)
      .waitFor()
    await page.waitForTimeout(1350)
    await find(`#seats .seat[data-seat="${dealer}"] .dealer`).waitFor()
    assert.equal(await find('#seats .seat.active').getAttribute('data-seat'), String(first))
    if (!before)
      assert.match(
        await find('#actions .caption').innerText(),
        lang === 'ar' ? /أول طلب لك/ : /You call first/,
      )
    await still(label + '-table')
    await page.waitForTimeout(600)
    await finish(start)
    if (scene === 'hold') {
      await tap('#topbar [data-do=menu]')
      await tap('#dialog [data-do=rules]')
      for (const index of before ? [0] : [0, -2]) {
        const section = find('#dialog details').nth(index)
        await section.locator('summary').click()
        await section.evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await page.waitForTimeout(400)
        if (!before) assert.match(await section.innerText(), lang === 'ar' ? /أول طلب/ : /first call/i)
        await still(index ? 'dealer' : 'bids')
        await section.locator('summary').click()
      }
    }
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

try {
  for (const lane of lanes) {
    await capture(lane, modes[0], 'hold')
    await capture(lane, modes[1], 'flip')
    await capture(lane, modes[2], 'pass')
    console.log(phase, lane)
  }
} finally {
  await browser.close()
  await server.close()
}
