import assert from 'node:assert/strict'
import test from 'node:test'
import { auditResult, download, observe, verified } from '../src/audit'
import { act, createGame, defaults, view, type View } from '../src/game/rules'
import type { Snapshot } from '../src/session'
import { partnerAce } from './optional'

function snapshot(code: string | null, v: View): Snapshot {
  return { code, view: v, players: [], deadline: 0, reaction: null }
}

function match(seed: string) {
  let game = createGame({ ...defaults, target: 31 }, seed)
  const views: View[] = []
  while (game.phase !== 'end') {
    views.push(view(game, 2))
    game = act(game, game.turn, view(game, game.turn).legal[0])
  }
  return { views, final: view(game, 2) }
}

test('receipt covers observed hands throughout the match, including a late arrival and partial tricks', () => {
  const { views, final } = match('late')
  const start = views.findIndex(v => v.phase === 'play' && v.tricks.length > 2 && v.trick.length > 0)
  assert.ok(start > 0)
  for (const v of views.slice(start)) observe(snapshot('late', v))
  assert.equal(verified(snapshot('late', final)), true)
  assert.equal(verified(snapshot('late', { ...final, reason: 'bawan' })), false)
  assert.equal(verified(snapshot('late', views[0])), false)
  for (const v of views) observe(snapshot(null, v))
  assert.equal(verified(snapshot(null, final)), true)
})

test('reveal cannot establish a commitment, change a hand or replace the original seed', () => {
  const { views, final } = match('proof')
  const first = views[0]
  observe(snapshot('ended', final))
  assert.equal(verified(snapshot('ended', final)), false)
  observe(snapshot('tampered', { ...first, hand: first.hand.slice(1) }))
  assert.equal(verified(snapshot('tampered', final)), false)
  observe(snapshot('switched', first))
  observe(snapshot('switched', { ...first, commitment: 'replacement' }))
  observe(snapshot('switched', first))
  assert.equal(verified(snapshot('switched', final)), false)
  observe(snapshot('other', match('other').views[0]))
  assert.equal(verified(snapshot('other', final)), false)
  // Guarded before any access to the browser's download API.
  download(snapshot('other', first))
})

test('a browser that lacks an opening or dealer rule cannot certify the receipt or claim a bad shuffle', () => {
  const { views, final } = match('newer')
  const unknown = snapshot('newer', {
    ...final,
    options: { ...final.options, jokerLead: 'future' as View['options']['jokerLead'] },
  })
  assert.equal(auditResult(unknown), 'missing')
  observe(snapshot('newer', views[0]))
  assert.equal(auditResult(unknown), 'refresh')
  assert.equal(verified(unknown), false)
  const future = { ...final, dealerRule: 'next' as View['dealerRule'] }
  assert.equal(auditResult(snapshot('newer', future)), 'refresh')
  assert.equal(auditResult(snapshot('newer', { ...future, commitment: 'changed' })), 'mismatch')
  assert.equal(auditResult(snapshot('newer', { ...final, dealerRule: undefined })), 'mismatch')
  assert.equal(auditResult(snapshot('newer', final)), 'verified')
  assert.equal(auditResult(snapshot('newer', { ...unknown.view, commitment: 'changed' })), 'mismatch')
})

for (const players of [4, 6] as const) {
  test(`Bo ${players} · in-memory fair play checks include a saved joker and detect a changed hand`, t => {
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() { throw new Error('Storage unavailable') },
    })
    t.after(() => {
      if (prior) Object.defineProperty(globalThis, 'sessionStorage', prior)
      else Reflect.deleteProperty(globalThis, 'sessionStorage')
    })
    const code = 'joker-' + players
    const start = partnerAce(players)
    const before = view(start, 0)
    const card = players === 4 ? '7C' : '8C'
    observe(snapshot(code, before))
    observe(snapshot(code + '-changed', { ...before, hand: before.hand.map(c => c === card ? 'AS' : c) }))
    let game = act(start, 0, { type: 'play', card })
    while (game.phase !== 'end') {
      observe(snapshot(code, view(game, 0)))
      game = act(game, game.turn, view(game, game.turn).legal[0])
    }
    const final = view(game, 0)
    assert.equal(auditResult(snapshot(code, final)), 'verified')
    assert.equal(auditResult(snapshot(code + '-changed', final)), 'mismatch')
    assert.equal(auditResult(snapshot(code + '-unseen', final)), 'missing')
  })
}
