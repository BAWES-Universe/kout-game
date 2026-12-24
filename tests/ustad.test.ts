import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/bots'
import { act, createGame, deck, defaults, legalCards, view, type Options, type View } from '../src/game/rules'

function opening(options: Options, cards: string) {
  const g = createGame(options, 'calls')
  const hand = cards.split(' ')
  assert.equal(hand.length, g.hands[0].length)
  const rest = deck(options).filter((c) => !hand.includes(c))
  assert.equal(rest.length, (options.players - 1) * hand.length)
  g.hands = g.hands.map((_, i) => (i ? rest.splice(0, hand.length) : hand))
  g.dealer = options.players - 1
  g.turn = 0
  return g
}

function call(v: View) {
  const action = chooseAction(v, 'hard')
  assert.equal(action.type, 'bid')
  assert.ok(v.legal.some((a) => a.type === 'bid' && a.bid === action.bid))
  return action.bid
}

for (const [players, old] of [
  [4, false],
  [6, false],
  [4, true],
] as const) {
  const mode = old ? 'Old Kout' : 'Bo ' + players
  const options = { ...defaults, players, old }

  test(mode + ' · recognizes long Hokom and bids up with support, but protects a match-winning Bab', () => {
    const seven = opening(options, old ? 'AS KS QS JS 10S 7C AH 7D' : 'JR JB AS KS QS AH 9C 7D 8D')
    const eight = opening(options, old ? 'AS KS QS JS 10S 9S AD AH' : 'JR AS KS QS JS 10S 9S AH KD')
    assert.equal(call(view(seven, 0)), 7)
    assert.equal(call(view(eight, 0)), 8)
    if (!old) {
      const sweep = opening(options, 'JR JB AS KS QS AH AC AD 10C')
      assert.equal(call(view(sweep, 0)), 9)
    }
    // The same hand is worth a raise over our partner in an open match.
    const raised = {
      ...seven,
      dealer: 0,
      maker: players - 2,
      bid: 5,
      bids: seven.bids.map((_, i) => (i === 0 ? null : i === players - 2 ? 5 : 0)),
    }
    assert.ok(call(view(raised, 0)) >= 7)
    for (const scores of [
      [96, 44],
      [46, 0],
    ] as const) {
      assert.equal(call(view({ ...raised, scores: [...scores] }, 0)), 0)
      assert.equal(call(view({ ...seven, scores: [...scores] }, 0)), 5)
    }
  })

  test(mode + ' · a complete deal never reads any hidden state, entropy or receipt', () => {
    let game = createGame(options, 'seats-only')
    while (!game.history.length) {
      const v = view(game, game.turn)
      const before = structuredClone(v)
      const restricted = new Proxy(v, {
        get(t, key, receiver) {
          assert.ok(!['seed', 'commitment', 'log', 'reveal', 'hands', 'hamam'].includes(String(key)))
          return Reflect.get(t, key, receiver)
        },
      })
      const action = chooseAction(restricted, 'hard')
      assert.deepEqual(action, chooseAction(before, 'hard'))
      assert.deepEqual(v, before)
      game = act(game, game.turn, action)
    }
  })
}

// Play legal, reproducible prefixes rather than constructing impossible end positions.
function position(options: Options, seed: number, moves: string) {
  const g = playPrefix(options, 'ustad-position/' + seed, moves)
  return view(g, g.turn)
}

function playPrefix(options: Options, seed: string, moves: string) {
  let g = createGame(options, seed)
  for (const step of moves.split(' ')) {
    const action = view(g, g.turn).legal.find((a) =>
      a.type === 'bid'
        ? String(a.bid) === step
        : a.type === 'play'
          ? a.card === step
          : a.type === 'trump' && a.suit === step,
    )
    assert.ok(action, step)
    g = act(g, g.turn, action)
  }
  return g
}

for (const [players, old, seed, moves, king] of [
  [4, false, 0, '0 0 0 5 S 6S 9S JR 8S AC 6C 7C JC', 'KC'],
  [
    6,
    false,
    0,
    '5 0 0 0 0 0 S 2S 8S 3H 4S AS JR 2H 3S JB 7H 4H AH 3C 5C 6C KC QC JC AC 6S 10S 4C 8C 9C',
    'KS',
  ],
  [4, true, 1, '0 0 0 5 D 7D 7C 8D 10D AD 9D 7H 8H', 'KD'],
] as const) {
  test((old ? 'Old Kout' : 'Bo ' + players) + ' · runs the king after the ace falls', () => {
    const v = position({ ...defaults, players, old }, seed, moves)
    assert.ok(v.tricks.flat().some((p) => p.card === 'A' + king[1]))
    assert.ok(!v.trick.length && v.legal.length > 1)
    assert.deepEqual(chooseAction(v, 'hard'), { type: 'play', card: king })
  })
}

test('saves the promoted king while partner is winning', () => {
  const v = position(defaults, 5, '5 0 0 0 D AC JB 6C 8C AS 6S 8S 8D 9D JD 7D QD KC JR 7C 9C QC JC')
  assert.ok(v.hand.includes('KS'))
  assert.deepEqual(chooseAction(v, 'hard'), { type: 'play', card: '7S' })
})

test('the Hokom ace is unbeatable with red in hand even before the last reply', () => {
  const v = position({ ...defaults, players: 6 }, 46, '0 0 6 0 0 0 D AH 6H 4H 2H 5H 8H 2D 3D')
  assert.deepEqual(legalCards(v).sort(), ['AD', 'JR'])
  for (const level of ['easy', 'normal', 'hard'] as const) {
    assert.deepEqual(chooseAction(v, level), { type: 'play', card: 'AD' })
  }
})

for (const players of [4, 6] as const) {
  test('Bo ' + players + ' · takes the last reply cheaply and never dumps a joker under a winner', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (const joker of ['JR', 'JB']) {
        const v = view(createGame({ ...defaults, players }, 'last-seat'), 0)
        const reply = (cards: string[], hand: string[]) => {
          const trick = cards.map((card, i) => ({ card, seat: i + 1, dead: false }))
          const turn: View = { ...v, phase: 'play', maker: 1, bid: 5, turn: 0, trump: 'S', trick, hand }
          turn.legal = legalCards(turn).map((card) => ({ type: 'play', card }))
          return chooseAction(turn, level)
        }
        const line = players === 4 ? ['8H', '7H', '9H'] : ['8H', '7H', '9H', '3H', '4H']
        assert.deepEqual(reply(line, ['JH', joker, '10H', '9D']), { type: 'play', card: '10H' })
        line[line.length - 1] = 'JR'
        assert.deepEqual(reply(line, ['AH', 'JB', '10H', '9D']), { type: 'play', card: '10H' })
      }
    }
  })
}

// In these actual deals we must sweep the rest. A cheaper winner now
// guarantees the next lead but leaves a dead joker at the end.
for (const [players, seed, prefix, cheap, cash] of [
  [4, 130, '0 5 0 0 H 10S KS AS JR QD JD 8D 7D 10C 7C 6C AC QS 6S JS 8H AH JH 10H 7H AD 9D 7S', 'QH', 'JB'],
  [
    6,
    65,
    '5 0 0 0 7 0 H AH 2S 6H 5H KH 3H 6S 10S 3S 4S 5S JS 4D 2C KD JB 7D 2D AC 5C 7C QC 9S 3C 4C 8C JC KS 2H 3D 9H 5D 6C 7H 8S QH 6D',
    '10H',
    'JR',
  ],
] as const) {
  test('Bo ' + players + ' · sees the dead lead several plays ahead and cashes in time', () => {
    const g = playPrefix({ ...defaults, players }, 'ustad-v1/' + seed, prefix)
    const v = view(g, g.turn)
    assert.ok(v.hand.length >= 3)
    assert.deepEqual(chooseAction(v, 'hard'), { type: 'play', card: cash })
    function finish(card: string) {
      let game = act(g, v.seat, { type: 'play', card })
      while (!game.history.length) {
        game = act(game, game.turn, chooseAction(view(game, game.turn), 'hard'))
      }
      return { won: game.history[0].team === v.seat % 2, dead: game.tricks.at(-1)![0].dead }
    }
    assert.deepEqual(finish(cheap), { won: false, dead: true })
    assert.deepEqual(finish(cash), { won: true, dead: false })
  })
}
