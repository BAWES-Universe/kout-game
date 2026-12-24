import assert from 'node:assert/strict'
import test from 'node:test'
import { sampleHands } from '../src/game/inference'
import {
  act,
  createGame,
  deck,
  defaults,
  isHamam,
  isJoker,
  legalCards,
  view,
  type Card,
  type Play,
  type View,
} from '../src/game/rules'

function opening(players: 4 | 6 = 4, old = false) {
  const v = view(createGame({ ...defaults, players, old }, 'B'), 0)
  const hand = ['6C', '7D', '9D', '9C', '10D', '8H', 'QH', '10H', '8D'].slice(old ? 1 : 0)
  return { ...v, hand, dealer: 0 }
}

function rate(v: View, seat: number, cards: Card[]) {
  const worlds = sampleHands(v, 512)
  assert.equal(worlds.length, 512)
  return (
    worlds.reduce((n, hands) => n + hands[seat].filter((c) => cards.includes(c)).length, 0) / worlds.length
  )
}

for (const { players, old } of [
  { players: 4, old: false },
  { players: 6, old: false },
  { players: 4, old: true },
] as const) {
  const mode = old ? 'Old Kout' : 'Bo ' + players
  test(mode + ' · a voluntary high call, Bab, early pass and unanswered seat give different reads', () => {
    const v = opening(players, old)
    const power = old ? ['AS', 'AH', 'AD', 'AC'] : ['JR', 'JB']
    const strength = (offer: number | null) =>
      rate(
        {
          ...v,
          bids: v.bids.map((_, i) => (i === 1 ? offer : null)),
          bid: offer || 0,
          maker: offer ? 1 : -1,
        },
        1,
        power,
      )
    assert.ok(strength(0) < strength(null))
    assert.ok(strength(null) < strength(5))
    assert.ok(strength(5) < strength(old ? 8 : 9))
    const high = { ...v, bids: v.bids.map((_, i) => (i === 1 ? 7 : null)), maker: 1, bid: 7 }
    const passed = { ...high, bids: high.bids.map((b, i) => (i === 2 ? 0 : b)) }
    assert.deepEqual(sampleHands(high, 12), sampleHands(passed, 12))
  })

  test(mode + ' · sampled hands can legally explain every public play, including partial hands', () => {
    const options = { ...defaults, old, players }
    for (const i of [1, 47, 107]) {
      let g = createGame(options, 'feasibility-' + i)
      while (g.phase === 'bid') g = act(g, g.turn, { type: 'bid', bid: g.bid ? 0 : 5 })
      g = act(g, g.turn, { type: 'trump', suit: i === 1 ? 'H' : 'D' })
      while (g.phase === 'play') {
        const v = view(g, g.turn)
        const worlds = sampleHands(v, 3)
        assert.ok(worlds.length)
        for (const world of worlds) {
          assert.deepEqual(
            world.map((h) => h.length),
            v.counts,
          )
          assert.deepEqual(world[v.seat], v.hand)
          for (const p of [...v.tricks.flat(), ...v.trick]) world[p.seat].push(p.card)
          assert.deepEqual(world.flat().sort(), deck(options).sort())
          assert.ok(world.every((h) => !isHamam(h)))
          const completed: Play[][] = []
          for (const trick of [...v.tricks, v.trick]) {
            const current: Play[] = []
            for (const p of trick) {
              const hand = world[p.seat]
              const legal = legalCards({ ...v, hand, seat: p.seat, trick: current, tricks: completed })
              assert.ok(legal.includes(p.card))
              hand.splice(hand.indexOf(p.card), 1)
              current.push(p)
            }
            completed.push(current)
          }
        }
        g = act(g, g.turn, v.legal[0])
      }
    }
  })
}

for (const players of [4, 6] as const) {
  test('Bo ' + players + ' · a forced dead opener with one card left locates the other joker', () => {
    let g = createGame({ ...defaults, players }, players === 4 ? 'deadforced-5' : 'deadforced-206')
    while (g.phase === 'bid') g = act(g, g.turn, { type: 'bid', bid: g.bid ? 0 : 5 })
    g = act(g, g.turn, { type: 'trump', suit: 'S' })
    while (g.tricks.length < 7) {
      const legal = view(g, g.turn).legal
      g = act(g, g.turn, legal.find((a) => a.type === 'play' && !isJoker(a.card)) ?? legal[0])
    }
    const seat = g.turn
    g = act(g, seat, { type: 'play', card: 'JR' })
    assert.ok(g.trick[0].dead)
    const worlds = sampleHands(view(g, g.turn), 32)
    assert.ok(worlds.length)
    for (const hands of worlds) assert.deepEqual(hands[seat], ['JB'])
  })
}

test('A forced Bab is weaker evidence than a voluntary call in the same seat', () => {
  const v = { ...opening(), dealer: 1, bids: [0, 5, 0, 0], maker: 1, bid: 5 }
  const power = ['AS', 'JR', 'JB']
  assert.ok(rate({ ...v, malzoom: true }, 1, power) < rate(v, 1, power))
})

test('Signals from a low lead, discard, or duck change the odds without excluding a legal winner', () => {
  const v: View = { ...opening(), trump: 'S', bid: 7, maker: 1, bids: [0, 7, 0, 0], phase: 'play' }
  function play(...cards: Card[]): View {
    const trick = cards.map((card, i) => ({ seat: i + 1, card, dead: false }))
    return { ...v, trick, counts: v.counts.map((n, i) => n - Number(i > 0 && i <= cards.length)) }
  }
  assert.ok(rate(play('7H'), 1, ['AH']) < rate(play('7S'), 1, ['AH']))
  const discarded = rate(play('7H', 'QD'), 2, ['AD'])
  assert.ok(discarded > 0 && discarded < rate(play('7H', '10C'), 2, ['AD']))

  function lastSeat(cards: Card[]) {
    const trick = cards.map((card, i) => ({ seat: (i + 2) % 4, card, dead: false }))
    return {
      ...v,
      maker: 2,
      bids: [0, 0, 7, 0],
      hand: v.hand.slice(1),
      counts: [8, 8, 8, 8],
      tricks: [trick],
    }
  }
  const duck = rate(lastSeat(['9S', '8S', '6S', '7S']), 1, ['AS', 'KS'])
  const partner = rate(lastSeat(['8S', '9S', '6S', '7S']), 1, ['AS', 'KS'])
  assert.ok(duck > 0 && duck < partner)
})

test('Sampling uses only the seat’s cards and public facts, including its random stream', () => {
  const v = opening()
  const guarded = new Proxy(v, {
    get(target, key, receiver) {
      if (['commitment', 'seed', 'hands', 'log', 'reveal'].includes(String(key)))
        assert.fail('Read ' + String(key))
      return Reflect.get(target, key, receiver)
    },
  })
  assert.deepEqual(sampleHands(guarded, 8), sampleHands(v, 8))
})
