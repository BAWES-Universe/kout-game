// Run with tsx scripts/gallery.mjs against a production build plus an isolated
// local database. Reuse docs/evidence/danah/after for common baselines.
// ONLY=encore --before captures the extra calls from a Danah archive under
// GALLERY_ROOT. Diwaniya still supports the original gallery comparisons.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { moments, practice } from './positions.mjs'
import { players } from './gallery-players.mjs'
import { saveCard } from './share-evidence.mjs'

const database = process.env.GALLERY_DB || 'http://127.0.0.1:3137'
assert.match(database, /^http:\/\/127\.0\.0\.1:\d+$/)
const before = process.argv.includes('--before')
const phase = before ? 'before' : 'after'
const root = resolve(process.env.GALLERY_ROOT || '.')
const legacy = before && !existsSync(join(root, 'src/career.ts'))
const archived = async (file) => import(pathToFileURL(join(root, 'src/game', file)).href)
const engine = before ? [await archived('rules.ts'), await archived('bots.ts')] : []
const out = resolve(process.env.EVIDENCE || 'artifacts/gallery', phase)
const only = process.env.ONLY?.split(',')
const enabled = (section) => !only || only.includes(section)
const lanes = (process.env.LANES || 'ar-phone,en-phone,ar-desktop,en-desktop').split(',')
for (const lane of lanes) assert.match(lane, /^(ar|en)-(phone|desktop)$/)
assert.equal(new Set(lanes).size, lanes.length, 'Each lane must run in its own browser context')

async function gallery(browser, url, lane, player) {
  const ar = lane.startsWith('ar')
  const phone = lane.endsWith('phone')
  const viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const context = await browser.newContext({
    viewport,
    isMobile: phone,
    hasTouch: phone,
    deviceScaleFactor: 1,
    locale: ar ? 'ar-KW' : 'en-US',
    reducedMotion: 'reduce',
  })
  const dir = join(out, lane)
  await mkdir(dir, { recursive: true })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const find = (sel) => page.locator(sel).first()
  const wait = (sel) => find(sel).waitFor()
  const tap = (sel) => (phone ? find(sel).tap() : find(sel).click())
  const close = () => tap('#dialog [data-do=close]')
  async function shot(id, delay = 130) {
    await page.waitForTimeout(delay)
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
    assert.deepEqual(errors, [])
    assert.equal(await page.locator('html').getAttribute('lang'), ar ? 'ar' : 'en')
    if (!before && !ar) assert.doesNotMatch(await page.locator('body').innerText(), /\btricks?\b/i)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 90 })
    await writeFile(join(dir, id + '.webp'), Buffer.from(data, 'base64'))
    console.log(phase, lane, id)
  }
  async function load(name) {
    const { save, card } = practice(name, ...engine)
    await page.evaluate(
      ([key, log]) => localStorage.setItem(key, log),
      [before ? 'kout.solo.v1' : 'kout.solo.v5', save],
    )
    await page.reload()
    if (!legacy) await tap('#lobby [data-do=resume]')
    await wait('#hand [data-card]')
    if (await find('[data-do=skip-coach]').isVisible()) await tap('[data-do=skip-coach]')
    return card
  }
  async function settle(name) {
    const card = await load(name)
    const bab = name === 'five' || name === 'double'
    const round = bab || ['made', 'missed', 'big', 'break'].includes(name)
    const action = find('.card.playable[data-card="' + card + '"]')
    await action.waitFor()
    if (bab) await shot(name + '-live')
    await action.press('Enter')
    if (legacy && bab) {
      await wait('#trick .taken')
      await find('#trick .taken').waitFor({ state: 'detached' })
      await wait('#actions.play')
    } else {
      if (!before && (!round || name === 'big' || name === 'break')) {
        await wait('#cloth.clinched #trick .taken')
        await shot(name + '-hand', 220)
      }
      await wait(round ? '#actions.round' : '#actions.end')
      if (!before) await wait('.result[data-moment=' + moments[name] + ']')
    }
    await shot(name, 600)
    if (!before && !bab) {
      await tap('.result [data-do=share-moment]')
      await saveCard(page, tap, dir, name, 'moment', shot)
    }
  }
  try {
    await page.goto(url)
    if (!legacy && enabled('welcome')) {
      // Start in Arabic even in the English browser context.
      await wait('html[lang=ar] #lobby [data-do=quick]')
      if (!ar) await tap('#lobby [data-do=language]')
      await shot('home', 1050)
      await tap('#lobby [data-do=menu]')
      await shot('settings')
      await close()
      await tap('#lobby [data-do=quick]')
      await tap('#dialog [data-avatar="2"]')
      await find('#name').fill(ar ? 'نورة' : 'Noura')
      await find('#name').blur()
      await shot('welcome')
      await tap('#dialog [data-do=welcome]')
      await wait('[data-bid].suggested')
      await shot('teach-bid')
      // Demonstrate all three decisions in one hand. Calling nine makes
      // this seat the trump caller, regardless of its recommended bid.
      await tap('[data-bid="9"]:enabled')
      await wait('[data-trump].suggested')
      if (!before) await wait('.lesson .suit-label svg')
      await shot('teach-trump')
      await tap('[data-trump].suggested')
      await wait('.card.playable.suggested')
      await shot('teach-play')
      await tap('[data-do=skip-coach]')
      await tap('#topbar [data-do=home]')
      await wait('#lobby [data-do=resume]')
      await shot('resume', 1050)
    }
    await page.evaluate(
      ({ ar, legacy }) => {
        localStorage.setItem('kout:avatar', '0')
        localStorage.setItem(legacy ? 'kout:language' : 'kout:ui-language', ar ? 'ar' : 'en')
        localStorage.setItem('kout:ready', 'true')
        localStorage.setItem('kout:name', ar ? 'ناصر' : 'Nasser')
      },
      { ar, legacy },
    )
    if (enabled('panels')) {
      await load('bid')
      await wait('[data-bid]:enabled')
      await tap('#topbar [data-do=menu]')
      await shot('menu')
      await tap('#dialog [data-do=profile]')
      await shot('profile')
      await close()
      await tap('#topbar [data-do=menu]')
      await tap('#dialog [data-do=rules]')
      await shot('guide')
      await close()
      await tap('#topbar [data-do=new]')
      await shot('setup')
      await tap('#dialog details summary')
      await shot('options')
      await close()
      await tap('#tools [data-do=react]')
      await shot('reactions')
      await tap('#dialog [data-react="3"]')
      await wait('.p0 .talk div')
      await shot('reaction')
    }
    if (enabled('details')) {
      await load('bid')
      await tap('#topbar [data-do=menu]')
      await tap('#dialog [data-do=rules]')
      const sections = page.locator('#dialog details')
      for (const [idx, key] of [
        [2, 'jokers'],
        [3, 'points'],
      ]) {
        const section = sections.nth(idx)
        await section.locator('summary').click()
        await section.evaluate((d) => d.scrollIntoView({ block: 'center' }))
        await shot(key)
        await section.locator('summary').click()
      }
      await close()
      await tap('#topbar [data-do=new]')
      await tap('#dialog details summary')
      if (before) await find('[data-key=jokerLead]').selectOption('ace')
      await find('.house-note').evaluate((d) => d.scrollIntoView({ block: 'center' }))
      await shot(before ? 'ace-rule' : 'bawan-rule')
      await tap('#dialog [data-do=join]')
      await find('#code').fill(legacy ? 'ZZZZZZZZZZZZ' : 'ZZZZZ')
      await tap('#dialog [data-do=enter]')
      await wait('#dialog[data-id=error]')
      await shot('no-table')
      await close()
    }
    if (enabled('play')) {
      for (const name of ['bid', 'trump', 'follow', 'six', 'six-play', 'old']) {
        await load(name)
        await wait('[data-bid]:enabled, [data-trump], .card.playable')
        await shot(name)
        if (name === 'follow') {
          await find('[data-card="QH"]').press('Enter')
          await wait('#trick .taken')
          await shot('trick')
        }
      }
    }
    if (!before && (enabled('results') || enabled('broken'))) {
      const card = await load('broken')
      const action = find('.card.playable[data-card="' + card + '"]')
      await action.waitFor()
      assert.deepEqual(await page.locator('.scores .stake').allTextContents(), ['+36', '+18'])
      await shot('nine-live')
      await action.press('Enter')
      await wait('#actions.round .result.lost')
      assert.equal(await find('.result .them.earned strong').textContent(), '+18')
      await shot('nine-broken', 600)
    }
    for (const name of Object.keys(moments)) {
      const extra = ['big', 'break', 'comeback'].includes(name)
      if (legacy && extra) continue
      const section = ['five', 'double'].includes(name) ? 'five' : 'results'
      if (!enabled(section) && !enabled(name) && !(extra && enabled('encore'))) continue
      await settle(name)
      if (name === 'win') {
        await tap((before ? '#topbar' : '.result') + ' [data-do=scores]')
        await shot('scores')
        await tap('#dialog details:has(ol) summary')
        await shot('history')
        await tap('#dialog details:has(ol) summary')
        await tap('#dialog details:has(code) summary')
        await find(legacy ? '[data-do=audit]' : '#dialog code').scrollIntoViewIfNeeded()
        await shot('verification')
        await close()
      }
    }
    if (!legacy && (enabled('pass') || enabled('results') || enabled('encore'))) {
      await load('pass')
      await tap('[data-bid="0"]:enabled')
      await wait(before ? '#actions.round' : '.result[data-moment=pass]')
      await shot('pass')
    }
    if (enabled('friends')) {
      await load('bid')
      await tap('#topbar [data-do=invite]')
      await shot('invite')
      await tap('#dialog [data-do=join]')
      await shot('join')
      await close()
      await tap('#topbar [data-do=invite]')
      await tap('#dialog [data-do=create]')
      await wait('#link')
      if (!legacy) {
        await wait('#dialog .invite-qr')
        await wait('#dialog [data-do=start-table]')
        assert.equal(await page.locator('#hand [data-card]').count(), 0)
      }
      await shot('share')
      if (!legacy) {
        const invite = await find('#link').inputValue()
        assert.equal(new URL(invite).origin, new URL(url).origin)
        await page.evaluate((ar) => {
          localStorage.clear()
          localStorage.setItem('kout:ui-language', ar ? 'ar' : 'en')
        }, ar)
        await page.goto(invite)
        await wait('#dialog[data-id=welcome] #name')
        await find('#name').fill(ar ? 'سالم' : 'Salem')
        await find('#name').blur()
        await shot('invitee')
      }
    }
    if (player) {
      await page.evaluate(
        ({ player, ar }) => {
          localStorage.clear()
          localStorage.setItem('kout:ready', 'true')
          localStorage.setItem('kout:ui-language', ar ? 'ar' : 'en')
          localStorage.setItem('kout:name', player.name)
          localStorage.setItem('kout:avatar', String(player.avatar))
          localStorage.setItem('kout-identity:' + location.origin + '/stdb/kout-diwaniya', player.token)
        },
        { player, ar },
      )
      await page.goto(url)
      await tap('#lobby [data-do=career]')
      await wait('#dialog .career[data-ready=true][aria-busy=false]')
      await shot('career')
      await tap('#dialog [data-cr-share]')
      await saveCard(page, tap, dir, 'player', 'profile', shot)
      await tap('#dialog .cr-level summary')
      await find('#dialog .cr-tiers').scrollIntoViewIfNeeded()
      await shot('tiers')
      await tap('#dialog .cr-level summary')
      for (const tab of ['awards', 'overall', 'weekly', 'friends']) {
        await tap('#dialog [data-career=' + tab + ']')
        await wait('#dialog .career[data-ready=true][aria-busy=false]')
        await shot(tab)
      }
      await close()
      await tap('#lobby [data-do=ranked]')
      await wait('#dialog[data-id=challenge]')
      await shot('challenge', 650)
      await tap('#dialog [data-do=start-ranked]')
      await wait('#actions.round .career-reward')
      await shot('reward', 2400)
      await tap('#actions [data-do=next]')
      await wait('[data-bid]:enabled')
      await wait('#tools .table-rank')
      await shot('ranked', 500)
      await page.goto(url + '?room=' + player.levelRoom)
      await wait('#actions [data-do=share-level]')
      await find('#toast.shown').waitFor({ state: 'detached' })
      await shot('level', 400)
      await tap('#actions [data-do=share-level]')
      await saveCard(page, tap, dir, 'level', 'level', shot)
    }
    assert.deepEqual(errors, [])
  } catch (error) {
    console.error(lane, (await page.locator('body').innerText()).slice(0, 600))
    await page.screenshot({ path: 'artifacts/gallery-failed-' + lane + '.png' })
    throw error
  } finally {
    await context.close()
  }
}

const identities = !before && enabled('career') ? await players(database) : []
const proxy = { '/stdb': { target: database, ws: true, rewrite: (path) => path.replace(/^\/stdb/, '') } }
const host = await preview({ root, preview: { host: '127.0.0.1', port: 0, proxy } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const url = 'http://127.0.0.1:' + host.httpServer.address().port
  const runs = await Promise.allSettled(
    lanes.map((lane) => {
      const arabic = lane.startsWith('ar')
      const identity = identities.filter((p) => (p.avatar % 2 === 0) === arabic)[
        lane.endsWith('phone') ? 0 : 1
      ]
      return gallery(browser, url, lane, identity)
    }),
  )
  for (const r of runs) if (r.status === 'rejected') throw r.reason
} finally {
  await browser.close()
  await host.close()
}
