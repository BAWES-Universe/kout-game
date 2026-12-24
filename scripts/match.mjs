import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { chooseAction } from '../src/game/bots.ts'
import { act, createGame, verify, view } from '../src/game/rules.ts'
import { practice } from './positions.mjs'
// Exercise real input, settlement and the replay download. Only time is
// accelerated here. Use capture.mjs for real-time motion and sound.
await mkdir('artifacts', { recursive: true })
const host = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const url = 'http://127.0.0.1:' + host.httpServer.address().port
try {
  for (const n of [4, 6, 0]) {
    const p = await b.newPage({
      viewport: n === 4 ? { width: 1280, height: 800 } : { width: 390, height: 844 },
      locale: n === 6 ? 'ar-KW' : 'en-US',
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(15000)
    const errors = []
    const workers = []
    p.on('worker', (worker) => workers.push(worker.url()))
    p.on('pageerror', (e) => {
      console.log(e)
      errors.push(e)
    })
    await p.clock.install({ time: new Date('2026-05-01T18:00:00Z') })
    await p.goto(url)
    assert.equal(await p.locator('html').getAttribute('lang'), 'ar')
    if (n !== 6) await p.click('#lobby [data-do=language]')
    await p.click('#lobby [data-do=new]')
    await p.click('[data-do=welcome]')
    await p.click('[data-players="' + n + '"]')
    await p.selectOption('[data-key="target"]', '31')
    assert.equal(await p.locator('[data-key="difficulty"]').inputValue(), 'hard')
    await p.click('[data-do=solo]')
    await p.waitForTimeout(200)
    await p.click('#topbar [data-do=scores]')
    const commit = await p.locator('#dialog code').textContent()
    await p.click('[data-do=close]')
    let steps = 0,
      cards = 0,
      rounds = 1
    for (; steps < 340; steps++) {
      const action = await p.evaluate(() => {
        const click = (sel) => document.querySelector(sel)?.click()
        if (document.querySelector('#actions.end')) return 'end'
        if (document.querySelector('[data-do=next]')) return 'next'
        const bids = document.querySelectorAll('[data-bid]:enabled')
        if (bids.length) {
          const choose =
            document.querySelector('[data-bid="9"]:enabled') ||
            document.querySelector('[data-bid="8"]:enabled') ||
            bids[0]
          choose.click()
          return 'bid'
        }
        if (document.querySelector('[data-trump]')) {
          click('[data-trump]')
          return 'hokom'
        }
        const card = document.querySelector('.card.playable')
        if (card) {
          const rect = card.getBoundingClientRect()
          for (const dy of [0.29, 0.45, 0.55])
            for (const dx of [0.21, 0.33, 0.1, 0.52, 0.6, 0.82]) {
              const x = rect.left + dx * rect.width,
                y = rect.top + dy * rect.height
              if (card.contains(document.elementFromPoint(x, y))) return { x, y, id: card.dataset.card }
            }
          return 'unreachable'
        }
        return 'wait'
      })
      assert.notEqual(action, 'unreachable')
      if (action === 'end') break
      if (action === 'next') {
        if (rounds === 1) await p.screenshot({ path: 'artifacts/round' + n + '.png' })
        rounds++
        await p.click('[data-do=next]')
      } else if (typeof action === 'object') {
        const { x, y, id } = action
        if (cards++ % 4 === 0) {
          await p.mouse.move(x, y)
          await p.mouse.down()
          await p.mouse.move(x + 14, y - 90, { steps: 3 })
          await p.mouse.up()
        } else {
          await p.mouse.click(x, y)
        }
        assert.equal(await p.locator('[data-card="' + id + '"]').count(), 0)
      }
      await p.clock.fastForward(3500)
    }
    assert.ok(steps < 340)
    await p.screenshot({ path: 'artifacts/end' + n + '.png' })
    await p.click('.result [data-do=scores]')
    await p.locator('#dialog details:has(code) summary').click()
    await p.screenshot({ path: 'artifacts/report' + n + '.png' })
    const [f] = await Promise.all([p.waitForEvent('download'), p.click('[data-do=audit]')])
    const v = JSON.parse(await readFile(await f.path(), 'utf8'))
    assert.ok(verify(v, commit))
    assert.ok(workers.some((url) => url.includes('solo.worker')))
    // At settlement the deal is public. Rebuild the information available
    // at each turn, including turns accelerated past the worker's reply.
    let game = createGame(v.options, v.reveal.seed)
    for (const action of v.reveal.log) {
      if (game.turn !== 0 && game.phase !== 'round') {
        assert.deepEqual(action, chooseAction(view(game, game.turn), 'hard'))
      }
      game = act(game, game.turn, action)
    }
    assert.deepEqual(v.options.target, 31)
    assert.equal(v.options.old, n === 0)
    assert.equal(v.options.difficulty, 'hard')
    assert.equal(v.options.players, n || 4)
    assert.equal(v.phase, 'end')
    const size = n ? 9 : 8
    assert.equal(v.history.length, rounds)
    let played = 0
    for (const deal of v.history) {
      const us = deal.maker % 2
      const count = deal.won[0] + deal.won[1]
      assert(count >= 1 && count <= size)
      if (deal.made) {
        assert.equal(deal.won[us], deal.bid)
        assert(deal.won[1 - us] <= size - deal.bid)
      } else {
        assert.equal(deal.won[1 - us], size - deal.bid + 1)
        assert(deal.won[us] < deal.bid)
      }
      played += count
    }
    assert.equal(cards, played)
    assert.equal(v.tricks.length + v.hand.length, size)
    console.log({ n, cards, rounds, steps, score: v.scores, verified: true })
    await p.click('#dialog [data-do=close]')
    await p.click('#actions [data-do=again]')
    await p.locator('#hand .card').first().waitFor()
    assert.equal(await p.locator('#hand .card').count(), n ? 9 : 8)
    await p.click('#topbar [data-do=home]')
    await p.click('#lobby [data-do=resume]')
    await p.locator('#hand .card').first().waitFor()
    assert.equal(await p.locator('#hand .card').count(), n ? 9 : 8)
    assert.ok(errors.length === 0)
    await p.close()
  }
  // The very first set of cards can decide a nine-call. Play the losing
  // opener through the UI and check the saved deal ends with eight cards left.
  const p = await b.newPage({ reducedMotion: 'reduce' })
  const { save, card } = practice('broken')
  await p.goto(url)
  await p.evaluate((value) => {
    localStorage.setItem('kout:ready', 'true')
    localStorage.setItem('kout.solo.v6', value)
  }, save)
  await p.reload()
  await p.click('#lobby [data-do=resume]')
  await p.locator('#hand .card').nth(8).waitFor()
  assert.deepEqual(await p.locator('.scores .stake').allTextContents(), ['+36', '+18'])
  await p.locator('.card.playable[data-card="' + card + '"]').press('Enter')
  await p.locator('#actions.round .result.lost').waitFor()
  assert.equal(await p.locator('.result .them.earned strong').textContent(), '+18')
  assert.equal(await p.locator('.settlement bdi').textContent(), '9 × 2 = 18')
  const log = await p.evaluate(() => JSON.parse(localStorage.getItem('kout.solo.v6')).log)
  assert.equal(log.filter((a) => a.type === 'play').length, 4)
  await p.click('#actions [data-do=next]')
  await p.locator('#hand .card').nth(8).waitFor()
  await p.close()
} finally {
  await b.close()
  await host.close()
}
