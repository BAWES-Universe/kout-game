// Compare the same legal positions on the previous and current production builds.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { opening, save } from '../tests/yikhees.ts'
import { replay } from '../src/game/rules.ts'
import { installAudioTap, record } from './record.mjs'

const before = process.argv.includes('--before')
const phase = before ? 'before' : 'after'
const outDir = before ? 'artifacts/yikhees/before' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function capture(lane, players) {
  const lang = lane.slice(0, 2)
  const mobile = lane.endsWith('phone')
  const dir = join(process.env.EVIDENCE || 'artifacts/yikhees/review', phase, lane)
  const scratch = join('artifacts/yikhees', phase + '-' + lane)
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
    const game = opening(players, players === 4 ? 8 : 5)
    // The old engine committed to "standard". Reconstruct the same cards
    // and actions under it. Neither seed requires a Hamam redraw.
    const original =
      players === 4
        ? '2da88e5297a6ef8e694dde975f6cc3dfa77d92b25e1cca172f853ecc2c434483'
        : '6aeee976f59fbb83641c2a5226e1f7f7fa99533de1335bca7db585989f183fc6'
    const data = before
      ? save(replay({ ...game.options, difficulty: 'normal', jokerLead: 'standard' }, game.seed, game.log, original))
      : save(game)
    await page.addInitScript(installAudioTap)
    await page.addInitScript(
      ({ lang, data, before }) => {
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
        localStorage.setItem('kout:ui-language', lang)
        localStorage.setItem(before ? 'kout.solo.v3' : 'kout.solo.v4', data)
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
    await find('.card.playable').first().waitFor()
    await page.mouse.move(1, 1)
    await page.waitForTimeout(1500)
    if (players === 4) {
      assert.equal(await find('[data-card=JR]').getAttribute('aria-disabled'), String(!before))
      await still('eight')
      if (!before) {
        await find('[data-card=JR]').press('Enter')
        await find('#toast.shown').waitFor()
        assert.match(await find('#toast').innerText(), lang === 'ar' ? /باون/ : /Bawan/)
        await page.waitForTimeout(320)
        await still('blocked')
        await find('#toast.shown').waitFor({ state: 'detached' })
      }
      await tap('#topbar [data-do=menu]')
      await tap('#dialog [data-do=rules]')
      const section = find('#dialog details').nth(2)
      await section.locator('summary').click()
      await section.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(390)
      if (!before) assert.match(await section.innerText(), lang === 'ar' ? /يخيس/ : /dies/)
      await still('rules')
      await tap('#dialog [data-do=close]')
      await tap('#topbar [data-do=new]')
      await tap('#dialog details summary')
      await find('.house-note').evaluate((el) => el.scrollIntoView({ block: 'center' }))
      assert.equal(await find('[data-key=jokerLead]').count(), Number(before))
      await page.waitForTimeout(360)
      await still('settings')
    } else {
      await still('last-card')
      const finish = await record(page, scratch, join(dir, 'last-hand.mp4'))
      const start = await page.evaluate(() => Date.now())
      await page.waitForTimeout(500)
      await tap('[data-card=JR]')
      for (const [i, card] of ['JR', 'JB'].entries()) {
        await find('[data-value=' + card + ']').waitFor()
        await page.waitForTimeout(570)
        assert.equal(await find('#trick .dead').count(), before ? 0 : i + 1)
        if (!before) {
          const copy = await find('#actions').innerText()
          assert.match(copy, lang === 'ar' ? /خاس/ : /dead/)
          assert.doesNotMatch(copy, lang === 'ar' ? /[a-z]/i : /\p{Script=Arabic}/u)
        }
        await still(i ? 'both' : 'red')
      }
      await find('#trick .taken').waitFor()
      assert.equal(await find('#trick .taken.dead').count(), 0)
      await page.waitForTimeout(400)
      await still('winner')
      await find('#actions.round .result').waitFor()
      await page.waitForTimeout(1200)
      await finish(start)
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
