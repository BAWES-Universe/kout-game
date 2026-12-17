import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import scan from 'jsqr'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Decode the captured pixels and compare the full URL across three separate browser contexts.
const db = process.env.GALLERY_DB || 'http://127.0.0.1:3137'
assert.match(db, /^http:\/\/127\.0\.0\.1:\d+$/)
const out = resolve(process.env.EVIDENCE || 'artifacts/gallery', 'after')
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
for (const lane of lanes) assert.match(lane, /^(ar|en)-(phone|desktop)$/)
const proxy = { '/stdb': { target: db, ws: true, rewrite: (path) => path.replace(/^\/stdb/, '') } }
const server = await preview({ preview: { host: '127.0.0.1', port: 0, proxy } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port

async function seating(browser, lane) {
  const [language, device] = lane.split('-')
  const ar = language === 'ar'
  const phone = device === 'phone'
  const viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const dir = join(out, lane)
  await mkdir(dir, { recursive: true })
  const errors = []
  const pages = []
  const hostName = ar ? 'خالد' : 'Khalid'
  const guestName = ar ? 'حمد' : 'Hamad'
  const tap = (page, selector) => (phone ? page.locator(selector).tap() : page.locator(selector).click())
  const start = '#dialog [data-do=start-table]'
  const hidden = async (page) => {
    assert.equal(await page.locator('#hand [data-card], #seats .seat, [data-bid]:enabled').count(), 0)
  }
  async function shot(page, key, link) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
    await page.waitForTimeout(180)
    assert.deepEqual(errors, [])
    assert.equal(await page.locator('html').getAttribute('lang'), language)
    await hidden(page)
    const cdp = await page.context().newCDPSession(page)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 90 })
    await cdp.detach()
    const path = join(dir, key + '.webp')
    await writeFile(path, Buffer.from(data, 'base64'))
    if (link) {
      const rgba = execFileSync(
        'ffmpeg',
        ['-v', 'error', '-threads', '1', '-i', path, '-threads', '1', '-frames:v', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-'],
        { maxBuffer: 8 * 1024 * 1024 },
      )
      assert.equal(scan(new Uint8ClampedArray(rgba), viewport.width, viewport.height)?.data, link)
    }
    console.log(lane, key, link ? 'QR matched the full invite URL' : 'OK')
  }
  async function joinPlayer(name, avatar, invite) {
    const page = await browser.newPage({
      viewport,
      isMobile: phone,
      hasTouch: phone,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      locale: ar ? 'ar-KW' : 'en-US',
    })
    pages.push(page)
    page.setDefaultTimeout(20000)
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(invite || url)
    if (!ar) await tap(page, invite ? '#dialog [data-do=link-language]' : '#lobby [data-do=language]')
    if (!invite) await tap(page, '#lobby [data-do=invite]')
    await tap(page, '#dialog [data-avatar="' + avatar + '"]')
    await page.locator('#name').fill(name)
    await tap(page, '#dialog [data-do=welcome]')
    return page
  }
  async function seats(host, guest, h, g) {
    for (const [page, mine, other, name] of [
      [host, h, g, guestName],
      [guest, g, h, hostName],
    ]) {
      await page.locator('.waiting-seat.mine[data-sit="' + mine + '"]').waitFor()
      await page
        .locator('.waiting-seat[data-sit="' + other + '"]')
        .getByText(name, { exact: true })
        .waitFor()
      const order = await page.locator('.waiting-seat .seat-face b').allTextContents()
      assert.deepEqual(order, ['1', '3', '5', '2', '4', '6'])
      assert.equal(await page.locator('.headcount bdi').innerText(), '2 / 6')
      assert.equal(await page.locator('.waiting-seat[data-sit="' + h + '"] .seat-id svg').count(), 1)
      assert.equal(await page.locator(start).count(), Number(page === host))
      await hidden(page)
    }
  }
  async function deal(page, mine, other, name) {
    await page.locator('.seat.us.p0[data-seat="' + mine + '"] .frame').waitFor()
    await page
      .locator('.seat.us[data-seat="' + other + '"]')
      .getByText(name, { exact: true })
      .waitFor()
    await page.locator('#hand [data-card]').nth(8).waitFor()
    assert.equal(await page.locator('.seat').count(), 6)
    return page.locator('#hand [data-card]').evaluateAll((cards) => cards.map((card) => card.dataset.card))
  }
  try {
    const host = await joinPlayer(hostName, 0)
    await tap(host, '#dialog [data-players="6"]')
    await tap(host, '#dialog [data-do=create]')
    await host.locator('.invite-qr').waitFor()
    const link = await host.locator('#link').inputValue()
    const flip = '#dialog [data-do=language]'
    await tap(host, flip)
    assert.equal(await host.locator('html').getAttribute('lang'), ar ? 'en' : 'ar')
    assert.equal(await host.locator('#link').inputValue(), link)
    await hidden(host)
    await tap(host, flip)
    assert.equal(await host.locator('html').getAttribute('lang'), language)
    assert.equal(await host.locator('#link').inputValue(), link)
    assert.equal(new URL(link).origin, url)
    const code = await host.locator('.room-code').innerText()
    assert.match(code, /^[2-9A-HJ-NP-Z]{5}$/)
    assert.equal(new URL(link).searchParams.get('room'), code)
    const guest = await joinPlayer(guestName, 7, link)
    await seats(host, guest, 0, 1)
    await tap(guest, '.waiting-seat[data-sit="2"]')
    await seats(host, guest, 0, 2)
    await shot(host, 'qr-teams', link)
    await tap(guest, '.waiting-seat[data-sit="0"]')
    const accept = '.seat-choice [data-sit="2"]'
    await host.locator(accept).waitFor()
    assert.ok(await host.locator(start).isDisabled())
    assert.equal(await guest.locator('.seat-choice [data-sit]').count(), 0)
    await shot(host, 'swap', link)
    await tap(host, accept)
    await seats(host, guest, 2, 0)
    await tap(host, start)
    const a = await deal(host, 2, 0, guestName)
    const b = await deal(guest, 0, 2, hostName)
    assert.equal(a.length, 9)
    assert.equal(b.length, 9)
    assert.equal(new Set([...a, ...b]).size, 18)
    const late = await joinPlayer(ar ? 'نور' : 'Noor', 6, link)
    await late.locator('#dialog[data-id=error]').waitFor()
    assert.match(await late.locator('#dialog').innerText(), ar ? /بلّشوا اللعب/ : /game has started/)
    await shot(late, 'locked')
    assert.deepEqual(await deal(host, 2, 0, guestName), a)
    assert.deepEqual(await deal(guest, 0, 2, hostName), b)
    assert.deepEqual(errors, [])
  } finally {
    await Promise.all(pages.map((p) => p.close()))
  }
}

let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  for (const lane of lanes) await seating(browser, lane)
} finally {
  await browser?.close()
  await server.close()
}
