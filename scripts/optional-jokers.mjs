// Compare the same legal positions on the previous and current production builds.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { save } from '../tests/yikhees.ts'
import { partnerAce } from '../tests/optional.ts'
import { play } from './play-card.mjs'
import { installAudioTap, record } from './record.mjs'

const before = process.argv.includes('--before')
const phase = before ? 'before' : 'after'
const outDir = before ? 'artifacts/optional/before' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function capture(lane, players) {
  const lang = lane.slice(0, 2)
  const mobile = lane.endsWith('phone')
  const dir = join(process.env.EVIDENCE || 'artifacts/optional/review', phase, lane)
  const scratch = join('artifacts/optional', phase + '-' + lane)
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
    const data = JSON.stringify({ ...JSON.parse(save(partnerAce(players))), tips: true })
    await page.addInitScript(installAudioTap)
    await page.addInitScript(
      ({ lang, data }) => {
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', lang === 'ar' ? 'ناصر' : 'Nasser')
        localStorage.setItem('kout:ui-language', lang)
        // The same previous-build save exercises Continue on both builds.
        localStorage.setItem('kout.solo.v4', data)
      },
      { lang, data },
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
    assert.equal(await find('#hand .card.playable').count(), before ? 1 : 5)
    const joker = players === 4 ? 'JR' : 'JB'
    assert.equal(await find('[data-card=' + joker + ']').getAttribute('aria-disabled'), 'false')
    if (!before) {
      const lesson = await find('.lesson').innerText()
      assert.match(lesson, lang === 'ar' ? /رفيجك ماكلها/ : /Save your joker/)
      assert.doesNotMatch(lesson, lang === 'ar' ? /[a-z]/i : /\p{Script=Arabic}/u)
    }
    await still('bo' + players)
    if (players === 4) {
      await tap('#topbar [data-do=menu]')
      await tap('#dialog [data-do=rules]')
      const section = find('#dialog details').nth(2)
      await section.locator('summary').click()
      await section.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(390)
      if (!before) assert.match(await section.innerText(), lang === 'ar' ? /مو مجبور/ : /never have to/)
      await still('rules')
      await section.locator('summary').click()
      const playRules = find('#dialog details').nth(1)
      await playRules.locator('summary').click()
      await playRules.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(350)
      await still('follow')
      await tap('#dialog [data-do=close]')
      await page.mouse.move(1, 1)
      await page.waitForTimeout(430)
      const finish = await record(page, scratch, join(dir, 'reply.mp4'))
      const start = await page.evaluate(() => Date.now())
      const reply = before ? 'JR' : '7C'
      await page.waitForTimeout(600)
      await play(page, mobile, reply)
      await find('#trick [data-value="' + reply + '"]').waitFor()
      await page.waitForTimeout(420)
      assert.equal(await find('#hand [data-card=JR]').count(), Number(!before))
      await still('reply')
      const won = find('#trick .taken')
      await won.waitFor()
      assert.equal(await won.getAttribute('data-value'), before ? 'JR' : 'AS')
      await page.waitForTimeout(440)
      await still('winner')
      await page.waitForTimeout(1150)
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
