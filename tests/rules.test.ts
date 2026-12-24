import assert from 'node:assert/strict'
import test from 'node:test'
import {
  act, callPoints, createGame, deck, defaults, handTarget, isJoker, lead, legalCards, parseOptions,
  playOf, rank, replay, suit, verify, view, winner,
  type Action, type Card, type Game, type Options, type Play, type PlayContext,
} from '../src/game/rules'

const seed = '56'.repeat(32)
const regular: Options = { ...defaults, difficulty: 'normal' }
const historical: Options = { ...regular, jokerLead: 'standard' }
const start = (patch: Partial<Options> = {}) => createGame({ ...defaults, ...patch }, seed)
const bid = (g: Game, n: number) => act(g, g.turn, { type: 'bid', bid: n })
const play = (g: Game, card: Card) => act(g, g.turn, { type: 'play', card })
const choices = (g: Game) => view(g, g.turn).legal
const trick = (...cards: Card[]): Play[] => cards.map((card, seat) => ({ card, seat, dead: false }))

test('exact deck composition, uniqueness, rank and balanced hands', () => {
  const four = deck(defaults)
  assert.equal(four.length, 36)
  assert.deepEqual(four.filter(c => rank(c) <= 6), ['6S', '6C'])
  assert.deepEqual(four.filter(isJoker), ['JR', 'JB'])
  const six = deck({ ...defaults, players: 6 })
  assert.equal(six.length, 54)
  assert.deepEqual(six.filter(c => suit(c) === 'H').map(rank), [2,3,4,5,6,7,8,9,10,11,12,13,14])
  const old = deck({ ...defaults, old: true })
  assert.equal(old.length, 32)
  assert.ok(old.every(c => !isJoker(c) && rank(c) >= 7))
  for (const g of [start(), start({ players: 6 }), start({ old: true })]) {
    assert.equal(g.hands.length, g.options.players)
    assert.ok(g.hands.every(h => h.length === (g.options.old ? 8 : 9)))
    assert.deepEqual([...new Set(g.hands.flat())].sort(), deck(g.options).sort())
  }
})

test('inspecting an old receipt keeps the next play in context at the deciding hand', () => {
  // Recorded from Diwaniya on the vector below. Nine broke on the fourth
  // hand. The old game continued with 10D, which is illegal under v2.
  const log: Action[] = [
    ...[9, 0, 0, 0].map(bid => ({ type: 'bid' as const, bid })),
    { type: 'trump', suit: 'C' },
    ...'QC 7C 6C 8C QH 10H AH 9H 7S 9S JB 10S JH 8H QS KH 10D'.split(' ')
      .map(card => ({ type: 'play' as const, card })),
  ]
  const legacy = replay(historical, seed, [])
  const before = replay(historical, seed, log, legacy.commitment, undefined, log.length - 1)
  assert.equal(before.phase, 'play')
  assert.deepEqual(before.scores, [0, 0])
  assert.deepEqual(before.won, [1, 3])
  assert.deepEqual(replay(historical, seed, log, legacy.commitment).trick[0].card, '10D')
  assert.throws(() => replay(defaults, seed, log, start().commitment), /Illegal action/)
  assert.throws(() => replay(historical, seed, log, legacy.commitment, undefined, log.length + 1))
})

test('v3 voids the all-number seat in the v1/v2 golden deal without moving the dealer', () => {
  const g = start()
  const legacy = replay(historical, seed, [])
  assert.equal(legacy.commitment, '4aa8d8023ae8f71ce23d935640ac29a51d25e433a2f71a67922d7ded06dc2ab3')
  const v2 = replay(historical, seed, [], 'bbe96638f22b400108d816799108af39a18b69e84e718ac17ea929c9c5293f84')
  assert.deepEqual(v2.hands, legacy.hands)
  const v3 = replay(historical, seed, [], '714250c113434a0b3188f7b41f937273d46a5cb5d025718f5cd5f6b67e1e5265')
  assert.deepEqual(g.hands, v3.hands)
  const fixed = replay(regular, seed, [], 'eaf2ee3dc836eefe55d34408a25419db60b3df3dc18d03843a956431a7de08b7')
  const previous = createGame(regular, seed)
  assert.equal(previous.commitment, '700d90a25f4d636108e107a4f289d80684b1e24fab705ba168468ddd6eef0958')
  assert.notEqual(previous.commitment, g.commitment)
  assert.deepEqual(previous.hands, g.hands)
  assert.equal(fixed.dealer, g.dealer)
  assert.deepEqual(fixed.hands, g.hands)
  assert.deepEqual(v2.hands[2], ['6S', '10C', '7H', '9C', '8H', '8S', '10S', '7C', '10H'])
  assert.deepEqual(g.hamam, { count: 1, seats: [2] })
  assert.deepEqual(g.hands[3], ['10C', '9C', 'AC', '7D', '9S', '6S', 'JD', 'JR', 'QH'])
  assert.equal(g.dealer, 0)
  assert.deepEqual(v2.hands[3], ['AS', 'KD', 'AD', 'JR', 'QD', 'QS', '6C', '7S', 'AH'])
  assert.equal(start({ players: 6 }).dealer, 2)
  assert.deepEqual(start(), g)
  assert.notDeepEqual(createGame(defaults, 'different').hands, g.hands)
  assert.notEqual(start({ kout: false }).commitment, g.commitment)
  assert.throws(() => createGame(defaults, ''))
})

test('room options validated at the trust boundary, unrelated fields discarded', () => {
  for (const patch of [
    { players: 5 }, { target: 1 }, { old: 'yes' }, { players: 6, old: true },
    { forceDealer: 1 }, { malzoom: 0 }, { bawan: 'every' }, { kout: null },
    { jokerLead: 'none' }, { timer: -1 }, { timer: 301 }, { timer: 1.5 }, { difficulty: 'god' },
  ]) assert.throws(() => parseOptions({ ...defaults, ...patch }))
  assert.throws(() => parseOptions(null))
  assert.deepEqual(parseOptions({ ...defaults, seed, hands: ['AS'], dealerRule: 'fixed' }), defaults)
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    assert.equal(start({ difficulty, timer: 0 }).options.difficulty, difficulty)
  }
})

test('counter-clockwise auction exactly once, strictly rising, then maker names hokom and leads', () => {
  for (const players of [4, 6] as const) {
    let g = start({ players })
    const first = g.turn
    assert.equal(first, (g.dealer + 1) % players)
    assert.deepEqual(choices(g).map(a => a.type === 'bid' && a.bid), [0, 5, 6, 7, 8, 9])
    assert.throws(() => bid(g, 4))
    assert.throws(() => bid(g, 10))
    g = bid(g, 6)
    assert.equal(g.turn, (first + 1) % players)
    assert.throws(() => bid(g, 6))
    assert.throws(() => bid(g, 5))
    const maker = g.turn
    g = bid(g, 9)
    for (let i = 2; i < players; i++) {
      assert.equal(g.turn, (first + i) % players)
      assert.deepEqual(choices(g), [{ type: 'bid', bid: 0 }])
      g = bid(g, 0)
    }
    assert.equal(g.bids.filter(b => b === 0).length, players - 2)
    assert.equal(g.phase, 'trump')
    assert.equal(g.turn, maker)
    assert.equal(g.maker, maker)
    assert.equal(g.malzoom, false)
    assert.throws(() => bid(g, 0))
    assert.throws(() => play(g, g.hands[g.turn][0]))
    assert.throws(() => act(g, first, { type: 'trump', suit: 'H' }))
    assert.equal(choices(g).length, 4)
    g = act(g, maker, { type: 'trump', suit: 'H' })
    assert.equal(g.trump, 'H')
    assert.equal(g.turn, maker)
    assert.equal(g.phase, 'play')
    assert.throws(() => play(g, g.hands[first][0]))
  }
})

test('all pass to dealer forces malzoom, with the full 5–9 range and no pass', () => {
  for (const players of [4, 6] as const) {
    let g = start({ players })
    while (g.turn !== g.dealer) g = bid(g, 0)
    assert.equal(g.malzoom, true)
    assert.throws(() => bid(g, 0))
    assert.deepEqual(choices(g).map(a => a.type === 'bid' && a.bid), [5, 6, 7, 8, 9])
    assert.equal(bid(g, 5).maker, g.dealer)
    assert.equal(bid(g, 8).maker, g.dealer)
  }
})

test('optional pass-out gives no points, keeps dealer, reshuffles and keeps the commitment', () => {
  let g = start({ forceDealer: false })
  while (g.phase === 'bid') g = bid(g, 0)
  assert.equal(g.phase, 'round')
  assert.equal(g.history[0].team, -1)
  assert.equal(g.history[0].points, 0)
  assert.deepEqual(g.scores, [0, 0])
  const next = act(g, 3, { type: 'next' })
  assert.equal(next.dealer, g.dealer)
  assert.equal(next.turn, (next.dealer + 1) % 4)
  assert.equal(next.round, 2)
  assert.equal(next.commitment, g.commitment)
  assert.notDeepEqual(next.hands, g.hands)
  assert.deepEqual(next.bids, [null, null, null, null])
  assert.throws(() => act(next, next.turn, { type: 'next' }))
})

test('an invalid or tampered request cannot change authoritative state or smuggle data into the log', () => {
  const g = start()
  const before = structuredClone(g)
  assert.throws(() => act(g, g.dealer, { type: 'bid', bid: 7 }))
  assert.throws(() => act(g, -1, { type: 'bid', bid: 7 }))
  assert.throws(() => act(g, g.turn, { type: 'bid', bid: '7' } as unknown as Action))
  assert.throws(() => act(g, g.turn, null as unknown as Action))
  const updated = act(g, g.turn, { type: 'bid', bid: 7, maker: 3, scores: [99, 0] } as Action)
  assert.deepEqual(updated.log, [{ type: 'bid', bid: 7 }])
  assert.deepEqual(g, before)
})

test('projection never includes other hands, private action log or seed before match end', () => {
  const g = start({ players: 6 })
  for (const badSeat of [-1, 0.5, 6, NaN]) assert.throws(() => view(g, badSeat))
  for (let seat = 0; seat < 6; seat++) {
    const v = view(g, seat)
    assert.equal(v.reveal, null)
    assert.equal(v.legal.length > 0, seat === g.turn)
    assert.deepEqual(v.hand, g.hands[seat])
    assert.deepEqual(v.counts, [9, 9, 9, 9, 9, 9])
    const wire = JSON.stringify(v)
    for (const key of ['hands', 'log', 'seed']) assert.ok(!(key in v))
    assert.ok(!wire.includes(g.seed))
    for (const card of g.hands.filter((_, i) => i !== seat).flat()) assert.ok(!wire.includes(JSON.stringify(card)))
  }
})

test('trick hierarchy is JR > trump ace > JB > trumps > led suit > discards', () => {
  assert.equal(winner(trick(), 'S'), -1)
  assert.equal(winner(trick('7H', 'AD', 'AC', '10H'), 'S'), 3)
  assert.equal(winner(trick('AH', '6S', 'KH', 'AD'), 'S'), 1)
  assert.equal(winner(trick('AH', '6S', 'KS', 'AD'), 'S'), 2)
  assert.equal(winner(trick('AH', 'JB', 'KS', 'AD'), 'S'), 1)
  assert.equal(winner(trick('AS', 'JB', 'KS', 'AD'), 'S'), 0)
  assert.equal(winner(trick('AS', 'JB', 'JR', 'KS'), 'S'), 2)
})

function context(patch: Partial<PlayContext> = {}): PlayContext {
  return { options: defaults, seat: 0, bid: 5, maker: 0, trump: 'S',
    hand: ['7H', '8S', 'AD', 'JR', 'JB'], trick: [], tricks: [], ...patch }
}

test('follow a printed suit if able, jokers are optional even on Hokom', () => {
  const ctx = context({ trick: trick('QH') })
  assert.deepEqual(legalCards(ctx), ['7H', 'JR', 'JB'])
  assert.deepEqual(legalCards({ ...ctx, trick: trick('AC') }), ctx.hand)
  for (const c of ['AS', 'JR', 'JB']) {
    assert.equal(lead(trick(c), 'S'), 'S')
    assert.deepEqual(legalCards(context({ trick: trick(c) })), ['8S', 'JR', 'JB'])
    assert.deepEqual(legalCards(context({ trick: trick(c), hand: ['AD', 'JB'] })), ['AD', 'JB'])
  }
})

test('legacy standard joker lead depends on team, contract, color or all four trump honors falling earlier', () => {
  assert.deepEqual(legalCards(context()), ['7H', '8S', 'AD'])
  for (const seat of [0, 2, 4]) {
    const options = { ...historical, players: 6 as const }
    assert.deepEqual(legalCards(context({ options, seat, bid: 8 })).filter(isJoker), ['JR'])
    assert.deepEqual(legalCards(context({ options, seat, bid: 9 })).filter(isJoker), ['JR', 'JB'])
    assert.deepEqual(legalCards(context({ options, seat: seat + 1, bid: 9 })).filter(isJoker), [])
  }
  const tricks = [trick('AS', 'KS', 'QS', 'JH')]
  assert.deepEqual(legalCards(context({ options: historical, tricks })).filter(isJoker), [])
  tricks.push(trick('JS', '9S', '10S', '6S'))
  assert.deepEqual(legalCards(context({ options: historical, tricks, seat: 1 })).filter(isJoker), ['JR', 'JB'])
})

test('joker lead variants for bids alone, every ordinary trump, or trump ace and caller exception', () => {
  function jokers(jokerLead: Options['jokerLead'], patch: Partial<PlayContext>) {
    return legalCards(context({ options: { ...defaults, jokerLead }, ...patch })).filter(isJoker)
  }
  const tricks = [trick('AS', 'KS', 'QS', 'JS')]
  assert.deepEqual(jokers('bid', { tricks }), [])
  assert.deepEqual(jokers('bid', { bid: 8 }), ['JR'])
  assert.deepEqual(jokers('bid', { bid: 9 }), ['JR', 'JB'])
  assert.deepEqual(jokers('all', { tricks, bid: 9 }), [])
  const all = [...tricks, trick('6S', '7S', '8S', '9S'), trick('10S', 'AH', 'KH', 'QH')]
  assert.deepEqual(jokers('all', { tricks: all, hand: ['AD', 'JR', 'JB'] }), ['JR', 'JB'])
  assert.deepEqual(jokers('ace', { seat: 2 }), [])
  assert.deepEqual(jokers('ace', { hand: ['AS', 'JR'] }), [])
  assert.deepEqual(jokers('ace', { hand: ['KS', 'JB'] }), ['JB'])
  assert.deepEqual(jokers('ace', { seat: 1, tricks: [trick('AS', '7S', '8S', '9S')] }), ['JR', 'JB'])
})

test('forced dead joker and second joker are both cancelled, third card leads and must be followed', () => {
  const first = context({ hand: ['JR'] })
  assert.deepEqual(legalCards(first), ['JR'])
  const a = playOf(first, 'JR')
  assert.equal(a.dead, true)
  assert.equal(winner([a], 'S'), -1)
  assert.equal(lead([a], 'S'), null)
  const b = playOf(context({ seat: 1, trick: [a] }), 'JB')
  assert.equal(b.dead, true)
  const c: Play = { seat: 2, card: '7H', dead: false }
  assert.equal(lead([a, b, c], 'S'), 'H')
  assert.deepEqual(legalCards(context({ trick: [a, b, c], hand: ['10H', 'AS'] })), ['10H'])
  assert.equal(winner([a, b, c, { seat: 3, card: 'AD', dead: false }], 'S'), 2)
  assert.equal(playOf(context({ bid: 9 }), 'JR').dead, false)
  assert.deepEqual(legalCards(context({ bid: 8, hand: ['JB', 'JR'] })), ['JB', 'JR'])
})

test('illegal leads and revokes rejected in act, winning seat leads the next trick', () => {
  const g: Game = { ...start(), phase: 'play', turn: 0, maker: 0, bid: 5, trump: 'S',
    hands: [['7H', 'JR'], ['8H', 'AS'], ['6S', '9C'], ['AH', 'KC']] }
  assert.throws(() => play(g, 'JR'))
  const h = play(g, '7H')
  assert.throws(() => play(h, 'AS'))
  const next = play(play(play(h, '8H'), '6S'), 'AH')
  assert.equal(next.turn, 2)
  assert.equal(next.tricks.length, 1)
  assert.deepEqual(next.won, [1, 0])
  assert.deepEqual(next.trick, [])
  assert.deepEqual(g.hands[0], ['7H', 'JR'])
  assert.deepEqual(g.won, [0, 0])
})

// Give the top trumps to the caller (seat 0) or the first defender (seat 1).
// Other cards are dealt from the same complete deck. Playing the first legal
// card now produces a sweep, so an extra trick cannot hide in the result.
function finish(
  contract: number, made: boolean, options: Partial<Options> = {},
  patch: Partial<Pick<Game, 'scores' | 'round' | 'malzoom'>> = {},
) {
  let g = start(options)
  const { old, players } = g.options
  const top = old
    ? ['AS', 'KS', 'QS', 'JS', '10S', '9S', '8S', '7S']
    : ['AS', 'KS', 'QS', 'JS', '10S', '9S', '8S', 'JR', 'JB']
  // Eight requires eight ordinary leads. Put black first among the
  // replies so it falls under the ace, leaving red in the caller's hand.
  if (!old && contract === 8 && made) top.splice(7, 2, '7S', 'JR')
  const rest = deck(g.options).filter(card => !top.includes(card))
  if (rest.includes('JB')) rest.unshift(rest.splice(rest.indexOf('JB'), 1)[0])
  const hands = g.hands.map((_, seat) => seat === (made ? 0 : 1) ? top : rest.splice(0, top.length))
  const dealer = patch.malzoom ? 0 : players - 1
  g = { ...g, ...patch, hands, dealer, turn: (dealer + 1) % players }
  while (g.phase === 'bid') g = bid(g, g.turn === 0 ? contract : 0)
  assert.equal(g.malzoom, !!patch.malzoom)
  g = act(g, 0, { type: 'trump', suit: 'S' })
  const scores = [...g.scores]
  const cutoff = made ? contract : (old ? 9 : 10) - contract
  for (let i = 0; i < cutoff * players; i++) {
    assert.equal(g.phase, 'play')
    assert.equal(g.tricks.length, Math.floor(i / players))
    assert.equal(g.trick.length, i % players)
    assert.deepEqual(g.scores, scores)
    assert.equal(g.history.length, 0)
    g = act(g, g.turn, choices(g)[0])
  }
  assert.ok(g.phase === 'round' || g.phase === 'end')
  assert.deepEqual(g.trick, [])
  assert.equal(g.tricks.length, cutoff)
  assert.equal(g.history.length, 1)
  assert.deepEqual(g.won, made ? [cutoff, 0] : [0, cutoff])
  assert.deepEqual(g.history[0].won, g.won)
  assert.equal(g.log.filter(a => a.type === 'play').length, cutoff * players)
  assert.ok(g.hands.every(hand => hand.length === top.length - cutoff))
  assert.equal(callPoints(g, made), g.history[0].points)
  return g
}

for (const mode of [
  { players: 4, old: false }, { players: 6, old: false }, { players: 4, old: true },
] as const) {
  const title = mode.old ? 'Old Kout' : 'Bo ' + mode.players
  test(title + ' scores every call exactly on the last card of the decisive trick', () => {
    const total = mode.old ? 8 : 9
    for (let n = 5; n <= total; n++) {
      for (const made of [true, false]) {
        const g = finish(n, made, mode)
        const success = n === total ? (mode.old ? 31 : 36) : n
        const failure = mode.old ? n : 2 * n
        const expected = made ? success : failure
        assert.equal(handTarget(g, 0), n)
        assert.equal(handTarget(g, 1), total + 1 - n)
        assert.equal(callPoints(g, true), success)
        assert.equal(callPoints(g, false), failure)
        assert.deepEqual(g.scores, made ? [expected, 0] : [0, expected])
        assert.equal(g.history[0].made, made)
        assert.equal(g.history[0].team, made ? 0 : 1)
        assert.equal(g.history[0].points, expected)
        assert.equal(g.phase, made && n === 9 ? 'end' : 'round')
        for (let seat = 0; seat < mode.players; seat++) {
          const v = view(g, seat)
          assert.deepEqual(v.legal, g.phase === 'end' ? [] : [{ type: 'next' }])
          if (v.hand.length) assert.throws(() => act(g, seat, { type: 'play', card: v.hand[0] }))
        }
        if (g.phase === 'round') {
          const next = act(g, g.turn, { type: 'next' })
          assert.deepEqual(next.scores, g.scores)
          assert.equal(next.history.length, 1)
          assert.deepEqual(next.won, [0, 0])
          assert.deepEqual(next.hands.flat().sort(), deck(g.options).sort())
        }
      }
    }
  })
}

test('a live Bawan can still be broken on the ninth trick by the final card', () => {
  let g = createGame({ ...defaults, players: 6 }, 'decisive-1081')
  const side = g.turn % 2
  g = bid(g, 9)
  while (g.phase === 'bid') g = bid(g, 0)
  g = act(g, g.turn, { type: 'trump', suit: 'S' })
  for (let i = 0; i < 53; i++) g = act(g, g.turn, choices(g)[0])
  assert.equal(g.won[side], 8)
  assert.equal(g.phase, 'play')
  assert.equal(g.trick.length, 5)
  assert.equal(winner(g.trick, 'S') % 2, side) // The caller's partner has the ace of diamonds.
  assert.deepEqual(g.scores, [0, 0])
  g = play(g, 'JS') // Last defender trumps it.

  assert.equal(g.phase, 'round')
  assert.equal(g.tricks.length, 9)
  assert.equal(g.won[1 - side], 1)
  assert.equal(g.scores[1 - side], 18)
})

test('malzoom penalty only applies to a forced five, with optional full penalty', () => {
  const forced = { malzoom: true }
  for (const players of [4, 6] as const) {
    assert.deepEqual(finish(5, false, { players }, forced).scores, [0, 5])
    assert.deepEqual(finish(5, false, { players, malzoom: 10 }, forced).scores, [0, 10])
    assert.deepEqual(finish(5, true, { players }, forced).scores, [5, 0])
    assert.deepEqual(finish(6, false, { players }, forced).scores, [0, 12])
  }
  assert.deepEqual(finish(5, false, { old: true, malzoom: 10 }, forced).scores, [0, 5])
})

test('old Kout is four seats, eight tricks, 5–8 auction, simple penalty and 31 for an eight contract', () => {
  const old = { old: true }
  const g = start(old)
  assert.throws(() => bid(g, 9))
  assert.deepEqual(choices(g).map(a => a.type === 'bid' && a.bid), [0, 5, 6, 7, 8])
  for (let n = 5; n <= 8; n++) {
    assert.deepEqual(finish(n, false, old).scores, [0, n])
    assert.deepEqual(finish(n, true, old).scores, [n === 8 ? 31 : n, 0])
  }
  assert.equal(finish(8, true, old).phase, 'round')
  assert.equal(finish(8, true, { ...old, target: 31 }).reason, 'target')
})

test('instant bawan victory defaults to first deal only, can be enabled always or never', () => {
  const bawan = finish(9, true)
  assert.equal(bawan.phase, 'end')
  assert.equal(bawan.winner, 0)
  assert.equal(bawan.reason, 'bawan')
  assert.deepEqual(choices(bawan), [])
  assert.throws(() => act(bawan, 0, { type: 'next' }))
  assert.equal(finish(9, true, {}, { round: 2 }).phase, 'round')
  assert.equal(finish(9, true, { bawan: 'never' }).phase, 'round')
  assert.equal(finish(9, true, { bawan: 'always' }, { round: 2 }).reason, 'bawan')
  assert.equal(finish(8, true).phase, 'round')
})

test('51–0 kout includes overshoot, either team, configurable and requires a clean sheet', () => {
  assert.equal(finish(5, true, {}, { scores: [45, 0] }).phase, 'round')
  assert.equal(finish(5, true, {}, { scores: [46, 0] }).reason, 'kout')
  const result = finish(5, false, {}, { scores: [0, 45] })
  assert.equal(result.reason, 'kout')
  assert.equal(result.winner, 1)
  assert.equal(finish(5, false, {}, { scores: [5, 45] }).phase, 'round')
  assert.equal(finish(5, false, { kout: false }, { scores: [0, 45] }).phase, 'round')
})

test('all targets finish exactly or on overshoot and continue below the threshold', () => {
  for (const target of [31, 51, 71, 101] as const) {
    assert.equal(finish(5, true, { target }, { scores: [target - 6, 5] }).phase, 'round')
    assert.equal(finish(5, true, { target }, { scores: [target - 5, 5] }).reason, 'target')
    assert.equal(finish(5, false, { target }, { scores: [5, target - 1] }).winner, 1)
  }
})

function assertDecisive(g: Game) {
  const side = g.maker % 2
  const total = g.options.old ? 8 : 9
  const defense = total - g.bid + 1
  assert.ok(g.won[side] <= g.bid && g.won[1 - side] <= defense)
  assert.equal(g.won[side] === g.bid || g.won[1 - side] === defense, g.phase !== 'play')
  assert.equal(g.won[0] + g.won[1], g.tricks.length)
  assert.ok(g.tricks.every(trick => trick.length === g.options.players))
}

test('full matches conserve cards, stop on the decisive trick and verify against the original commitment', () => {
  for (const options of [{}, { players: 6 }, { old: true }] as Partial<Options>[]) {
    let g = start(options)
    const hash = g.commitment
    const cards = deck(g.options).sort()
    while (g.phase !== 'end') {
      const v = view(g, g.turn)
      assert.equal(v.reveal, null)
      assert.equal(v.commitment, hash)
      assert.ok(v.legal.length > 0)
      assert.ok(g.log.length < 41 * 62) // at most 41 scoring deals, 62 moves each
      assert.deepEqual([
        ...g.hands.flat(), ...g.tricks.flat().map(p => p.card), ...g.trick.map(p => p.card),
      ].sort(), cards)
      if (g.phase === 'round') {
        assertDecisive(g)
        assert.equal(g.history.length, g.round)
      }
      g = act(g, g.turn, v.legal[0])
    }
    assertDecisive(g)
    const final = view(g, 1)
    assert.ok(final.reveal)
    assert.ok(verify(JSON.parse(JSON.stringify(final)), hash))
    assert.ok(verify({ seat: 1, ...Object.fromEntries(Object.entries(final).reverse()) } as typeof final, hash))
    assert.ok(!verify(final, 'unrelated-commitment'))
    assert.ok(!verify({ ...final, scores: [0, 0] }, hash))
    assert.ok(!verify({ ...final, dealerRule: undefined }, hash))
    assert.ok(!verify({ ...final, reveal: { ...final.reveal, seed: 'substituted' } }, hash))
    assert.ok(!verify({ ...final, reveal: { ...final.reveal, log: [{ type: 'next' }] } }, hash))
    assert.ok(!verify({ ...final, options: { ...final.options, kout: false } }, hash))
  }
})

test('mixed room settings and legal plays always progress to a replayable result', () => {
  // Seeded action selection keeps any failing sequence reproducible.
  let state = 0x4b4f5554
  function choose<T>(values: T[]): T {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return values[Math.floor(state * values.length / 2 ** 32)]
  }
  for (let i = 0; i < 48; i++) {
    const old = i % 3 === 0
    const options: Options = {
      ...defaults, old, players: i % 3 === 1 ? 6 : 4, target: 31,
      malzoom: choose<Options['malzoom']>([5, 10]), forceDealer: choose([true, false]),
      bawan: choose<Options['bawan']>(['first', 'always', 'never']),
    }
    let g = createGame(options, 'mixed-' + i)
    while (g.phase !== 'end') {
      const moves = choices(g)
      assert.ok(moves.length && g.log.length < 2_000)
      const previous = g
      g = act(g, g.turn, choose(moves))
      if (previous.phase === 'round') {
        assert.equal(g.turn, (g.dealer + 1) % options.players)
        assert.ok(g.scores[g.dealer % 2] <= g.scores[g.turn % 2])
        if (g.scores[0] === g.scores[1] || previous.maker < 0) assert.equal(g.dealer, previous.dealer)
        else assert.ok(g.dealer === previous.dealer || g.dealer === (previous.dealer + 1) % options.players)
      }
      if (g.tricks.length > previous.tricks.length) {
        assertDecisive(g)
        const latest = g.tricks.at(-1)!
        assert.equal(new Set(latest.map(p => p.seat)).size, options.players)
        for (const [index, p] of latest.entries()) {
          assert.equal(p.seat, (latest[0].seat + index) % options.players)
        }
        const seat = winner(latest, g.trump!)
        assert.equal(g.won[seat % 2], previous.won[seat % 2] + 1)
        if (g.phase === 'play') assert.equal(g.turn, seat)
      }
      if (g.history.length > previous.history.length) {
        const result = g.history.at(-1)!
        if (!result.bid) assert.deepEqual(g.scores, previous.scores)
        else {
          const team = result.made ? result.maker % 2 : 1 - result.maker % 2
          assert.equal(g.scores[team], previous.scores[team] + result.points)
          assert.equal(g.scores[1 - team], previous.scores[1 - team])
          assert.equal(previous.trick.length, options.players - 1)
          assert.equal(g.tricks.length, previous.tricks.length + 1)
        }
      }
    }
    assert.ok(verify(view(g, i % options.players)))
  }
})
