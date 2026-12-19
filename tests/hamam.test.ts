import assert from 'node:assert/strict'
import test from 'node:test'
import {
  act,
  createGame,
  deck,
  defaults,
  isHamam,
  parseOptions,
  replay,
  verify,
  view,
  type Game,
} from '../src/game/rules'
import { observe, verified } from '../src/audit'
import { dealView, type Snapshot } from '../src/session'
import { guide } from '../src/guide'

const seed = (hex: string) => hex.padStart(64, '0')
const six = { ...defaults, players: 6 } as const

test('Hamam includes tens and excludes every honor and either joker, even alone among numbers', () => {
  const numbers = ['9S', '8S', '7S', '6S', '9C', '8C', '7C', '10D', '7D']
  assert.ok(isHamam(numbers))
  assert.equal(isHamam([]), false)
  for (const card of deck(six)) {
    assert.equal(isHamam([...numbers.slice(1), card]), /^\d/.test(card), card)
  }
  assert.deepEqual(parseOptions({ ...defaults, hamam: false }), defaults)
})

for (const [options, hex, count, seats] of [
  [defaults, '1f54', 1, [0]],
  [six, '1', 1, [1]],
  [six, 'f1', 1, [3, 4]], // two all-number hands in the same deal
  [six, '1d', 3, [2, 5, 3]], // three consecutive void deals
  [{ ...defaults, old: true }, '6', 1, [2]],
] as const) {
  test(`Bo ${options.players} ${options.old ? 'old ' : ''}${hex} · ${count} redraws, seats ${seats}`, () => {
    const initial = replay(options, seed(hex), [])
    const g = createGame(options, seed(hex))
    assert.ok(initial.hands[seats[0]].every((c) => /^\d/.test(c)))
    assert.deepEqual(g.hamam, { count, seats })
    assert.equal(g.dealer, initial.dealer)
    assert.equal(g.turn, initial.turn)
    assert.equal(g.round, 1)
    assert.equal(g.phase, 'bid')
    assert.deepEqual(g.log, [])
    assert.deepEqual(g.scores, [0, 0])
    assert.deepEqual(g.history, [])
    assert.deepEqual(g.hands.flat().sort(), deck(options).sort())
    for (const [i, hand] of g.hands.entries()) {
      assert.equal(hand.length, options.old ? 8 : 9)
      assert.ok(hand.some((c) => !/^\d/.test(c)))
      const banner = dealView(g, i, true)
      assert.deepEqual(banner.hamam, { count, yours: seats.some((s) => s === i) })
      assert.deepEqual(banner.view.hand, hand)
      assert.deepEqual(banner.view.legal, [])
      assert.doesNotMatch(JSON.stringify(banner), /"(?:seats|hands|seed|log)"/)
      assert.deepEqual(dealView(g, i, false), { view: view(g, i) })
    }
    assert.deepEqual(replay(options, g.seed, [], g.commitment), g)
    assert.throws(() => act(g, g.turn, { type: 'next' }))
  })
}

test('a clean opening keeps the exact shuffle and cut of the original deal', () => {
  for (const options of [defaults, six, { ...defaults, old: true }]) {
    for (let i = 0; i < 128; i++) {
      const g = createGame(options, String(i))
      const original = replay(options, g.seed, [])
      const invalid = original.hands.some((hand) => hand.every((c) => /^\d/.test(c)))
      assert.equal(!!g.hamam?.count, invalid)
      assert.ok(g.hands.every((hand) => hand.some((c) => !/^\d/.test(c))))
      if (!invalid) assert.deepEqual(g.hands, original.hands)
    }
  }
})

function pass(g: Game) {
  while (g.phase === 'bid') g = act(g, g.turn, { type: 'bid', bid: 0 })
  assert.equal(g.phase, 'round')
  return g
}

for (const [options, hex, currentSeed] of [
  [defaults, '7ad', 'talab-71'],
  [six, '7', 'talab-1'],
] as const) {
  test(`Bo ${options.players} · Hamam retries the chosen dealer on current and legacy tables`, () => {
    const opts = { ...options, forceDealer: false }
    const original = pass(replay(opts, seed(hex), []))
    const current = pass(createGame(opts, currentSeed))
    const oldLog = [...original.log, { type: 'next' } as const]
    assert.ok(replay(opts, original.seed, oldLog, original.commitment).hands.some(isHamam))
    for (const prev of [original, current]) {
      const g = act(prev, prev.turn, { type: 'next' })
      assert.equal(g.hamam?.count, 1)
      assert.ok(!g.hands.some(isHamam))
      assert.equal(g.dealer, prev === original ? (prev.dealer + 1) % options.players : prev.dealer)
      assert.equal(g.turn, (g.dealer + 1) % options.players)
      assert.equal(g.round, 2)
      assert.deepEqual(g.history, prev.history)
      assert.deepEqual(g.scores, prev.scores)
      assert.deepEqual(g.log.at(-1), prev === original ? { type: 'next', upgrade: 3 } : { type: 'next' })
      assert.deepEqual(replay(opts, g.seed, g.log, g.commitment), g)
    }
  })
}

test('two voids retain first-deal Bawan, one credited result and one auditable opening', () => {
  let g = createGame(six, seed('66'))
  assert.equal(g.hamam?.count, 2)
  const accepted = g.hands[0]
  const frame = (announcing: boolean): Snapshot => ({
    ...dealView(g, 0, announcing),
    code: null,
    players: [],
    deadline: 0,
    reaction: null,
  })
  // Simulate a previous build, which sees the card view but has no Hamam UI.
  const olderTab = { ...frame(true), hamam: undefined, code: 'OLDER' }
  observe(olderTab)
  observe({ ...frame(false), code: 'OLDER' })
  observe(frame(true))
  observe(frame(false))
  const announced = frame(true)
  const code = 'AUDIT'
  observe({ ...announced, code, view: { ...announced.view, commitment: 'different' } })
  observe({ ...frame(false), code })
  for (const bid of [9, 0, 0, 0, 0, 0]) g = act(g, g.turn, { type: 'bid', bid })
  g = act(g, g.turn, { type: 'trump', suit: 'S' })
  const cards = [
    '2C 3C QC 7S JB 4C',
    '5C 10C 6C 9C AC 4H',
    '4D 6D 2D 3D AD KD',
    '8S 10S 4S 5H AS 2S',
    '8C 6S JS JC 2H 7D',
    'JR 7H 9S 8D 5S 3H',
    '5D JH 6H QD QS 9D',
    'KC 10H 3S KH 9H 8H',
    'KS AH QH 10D 7C JD',
  ]
  for (const card of cards.join(' ').split(' ')) g = act(g, g.turn, { type: 'play', card })
  assert.equal(g.reason, 'bawan')
  assert.deepEqual(g.scores, [0, 36])
  assert.equal(g.history.length, 1)
  assert.ok(verified(frame(false)))
  assert.ok(verified({ ...frame(false), code: 'OLDER' }))
  assert.equal(verified({ ...frame(false), code }), false)
  let seen = 0
  assert.ok(
    verify(view(g, 0), g.commitment, (opening) => {
      seen++
      assert.deepEqual(opening.hand, accepted)
      return true
    }),
  )
  assert.equal(seen, 1)
  assert.equal(
    verify(view(g, 0), g.commitment, () => false),
    false,
  )
})

test('Hamam is in both guides, with no credits or external links', () => {
  for (const options of [defaults, six, { ...defaults, old: true }]) {
    for (const ar of [true, false]) {
      const text = guide(options, ar)
      assert.match(text, ar ? /حمام/ : /Hamam/)
      assert.match(text, ar ? /ماكو نقاط/ : /No points/)
      assert.doesNotMatch(text, /<a\b|elevenlabs/i)
    }
  }
})
