import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction, sampleHands } from '../src/game/bots'
import {
  act,
  defaults,
  isJoker,
  legalCards,
  replay,
  suit,
  suits,
  verify,
  view,
  winner,
  type Action,
  type Game,
  type PlayContext,
} from '../src/game/rules'
import { guide } from '../src/guide'
import { partnerAce } from './optional'

const levels = ['easy', 'normal', 'hard'] as const
const play = (game: Game, card: string) => act(game, game.turn, { type: 'play', card })

for (const players of [4, 6] as const) {
  test(`Bo ${players} · partner’s A♠ is winning over 8♠ and every club is playable`, () => {
    const g = partnerAce(players)
    const v = view(g, 0)
    const joker = players === 4 ? 'JR' : 'JB'
    assert.equal(v.turn, 0)
    assert.equal(v.trump, 'S')
    assert.equal(v.bid, 5)
    assert.equal(v.malzoom, false)
    assert.deepEqual(v.won, [3, 1])
    assert.deepEqual(
      v.trick.map((p) => p.card),
      ['AS', '8S'],
    )
    assert.equal(winner(v.trick, 'S'), players - 2)
    if (players === 4) assert.deepEqual(v.hand.slice().sort(), ['7C', '9C', 'JR', 'KC', 'QC'])
    assert.deepEqual(
      v.legal,
      v.hand.map((card) => ({ type: 'play', card })),
    )
    for (const card of v.hand) {
      const next = play(g, card)
      assert.equal(next.hands[0].includes(joker), card !== joker)
      assert.equal(winner(next.trick, 'S'), card === 'JR' ? 0 : players - 2)
      assert.deepEqual(replay(g.options, g.seed, next.log, g.commitment), next)
    }
    assert.throws(() => play(g, 'AS'), /Illegal action/)
    for (const level of levels) {
      const move = chooseAction(v, level)
      assert.ok(move.type === 'play' && !isJoker(move.card))
      assert.equal(move.card, players === 4 ? '7C' : '8C')
    }
  })

  test(`Bo ${players} · a new discard survives a complete exported match`, () => {
    const start = partnerAce(players)
    let game = play(start, players === 4 ? '7C' : '8C')
    while (game.phase !== 'end') {
      const v = view(game, game.turn)
      game = act(game, v.seat, v.phase === 'round' ? { type: 'next' } : chooseAction(v, 'normal'))
    }
    for (let seat = 0; seat < players; seat++) {
      const receipt: ReturnType<typeof view> = JSON.parse(JSON.stringify(view(game, seat)))
      assert.ok(verify(receipt, start.commitment))
      assert.ok(receipt.reveal)
      receipt.reveal.log[start.log.length] = { type: 'play', card: 'AS' }
      assert.equal(verify(receipt, start.commitment), false)
    }
  })

  test(`Bo ${players} · only the ordinary suit obliges a reply, even on a live Bawan lead`, () => {
    for (const trump of suits) {
      const other = suits.find((s) => s !== trump)!
      for (const joker of ['JR', 'JB']) {
        for (const opening of ['A' + trump, joker === 'JR' ? 'JB' : 'JR']) {
          const ctx: PlayContext = {
            options: { ...defaults, players },
            seat: 1,
            trump,
            maker: 0,
            bid: 9,
            tricks: [],
            trick: [{ seat: 0, card: opening, dead: false }],
            hand: ['7' + other, joker],
          }
          assert.deepEqual(legalCards(ctx), ctx.hand)
          assert.deepEqual(legalCards({ ...ctx, hand: [joker] }), [joker])
          assert.deepEqual(legalCards({ ...ctx, hand: [...ctx.hand, 'J' + trump] }), [joker, 'J' + trump])
        }
      }
      const hand = ['7' + other, 'JR', 'JB']
      const ctx: PlayContext = {
        options: { ...defaults, players },
        seat: 2,
        trump,
        maker: 0,
        bid: 5,
        tricks: [],
        trick: [
          { seat: 0, card: 'K' + trump, dead: false },
          { seat: 1, card: '8' + trump, dead: false },
        ],
        hand,
      }
      assert.deepEqual(legalCards(ctx), hand)
      assert.deepEqual(legalCards({ ...ctx, hand: ['J' + trump, ...hand] }), ['J' + trump, 'JR', 'JB'])
      assert.deepEqual(
        legalCards({
          ...ctx,
          hand: ['J' + trump, ...hand],
          trick: [{ seat: 1, card: 'Q' + other, dead: false }],
        }),
        hand,
      )
    }
  })

  test(`Bo ${players} · a discard rules out spades but cannot locate a saved joker`, () => {
    const joker = players === 4 ? 'JR' : 'JB'
    let game = play(partnerAce(players), players === 4 ? '7C' : '8C')
    // The inference must hold both on the table and after collection.
    for (const collected of [false, true]) {
      if (collected) {
        while (game.trick.length) game = act(game, game.turn, view(game, game.turn).legal[0])
      }
      const observer = view(game, 1)
      const worlds = sampleHands(observer, 96)
      assert.ok(worlds.length)
      assert.ok(worlds.some((hands) => hands[0].includes(joker)))
      assert.ok(worlds.some((hands) => !hands[0].includes(joker)))
      for (const hands of worlds) {
        assert.ok(hands[0].every((c) => suit(c) !== 'S'))
        assert.deepEqual(hands[1], observer.hand)
        assert.deepEqual(
          hands.map((hand) => hand.length),
          observer.counts,
        )
      }
    }
  })

  test(`Bo ${players} · answering with a joker says nothing about holding Hokom`, () => {
    const game = play(partnerAce(players), players === 4 ? 'JR' : 'JB')
    const worlds = sampleHands(view(game, 1), 96)
    assert.ok(worlds.some((hands) => hands[0].some((card) => suit(card) === 'S')))
  })

  test(`Bo ${players} · save both colors even if an ordinary reply would overtake partner`, () => {
    const seat = view(partnerAce(players), 0)
    for (const hand of [
      ['JR', 'AS'],
      ['JB', 'AS'],
      ['JB', 'JR', 'KC'],
      ['JB', 'JR', 'QS'],
    ]) {
      const trick = [{ ...seat.trick[0], card: 'JS' }, seat.trick[1]]
      const ctx = { ...seat, trick, hand }
      const legal: Action[] = legalCards(ctx).map((card) => ({ type: 'play', card }))
      for (const level of levels) {
        assert.deepEqual(chooseAction({ ...ctx, legal }, level), {
          type: 'play',
          card: hand.find((c) => !isJoker(c)),
        })
      }
    }
  })
}

// The previous release forced these joker replies. Both receipts end in
// Bawan. Retain the original hashes, actions and outcomes without re-dealing.
for (const [players, seed, commitment, line, scores] of [
  [
    4,
    'receipt-965',
    'bec020cfb50357b888bfc35fb4d1841b596d1f9ac405adb335c3e8c9977d6bce',
    '10C 9C QC 8C 9D 8D QD JD AS 10S KS QS 9H AH JB QH JS 8S JR 6S 7D 7C AD 10D KD 10H AC JC 9S 7H 6C 7S 8H JH KH KC',
    [0, 36],
  ],
  [
    6,
    'receipt-596',
    'bd4fe9068492169fdad1467545c16cc8b4707091b6e56fbab12c7d624bd393cb',
    'AD 9D 3D 5D 10D JD JC 8C 4C 3H AC KC 6S 7S JR JS KS QS 7H QH JB KH 8H 7C AS 10S 2S 4S 5H 3S 9S 2H 10C QD 6C 5S 4D 2D 8D 9C KD 7D JH 10H 4H 6H 5C 2C 9H 6D 8S AH 3C QC',
    [36, 0],
  ],
] as const) {
  test(`Bo ${players} · pre-change Bawan receipt still verifies`, () => {
    const log: Action[] = [
      ...Array.from({ length: players }, (_, seat) => ({ type: 'bid' as const, bid: seat ? 0 : 9 })),
      { type: 'trump', suit: 'S' },
      ...line.split(' ').map((card) => ({ type: 'play' as const, card })),
    ]
    const done = replay({ ...defaults, players, difficulty: 'normal', target: 31, timer: 0 }, seed, log, commitment)
    assert.deepEqual(done.scores, scores)
    assert.equal(done.reason, 'bawan')
    assert.deepEqual(done.log, log)
    assert.ok(verify(view(done, 0), commitment))
  })
}

test('the guide explains both choices in the selected language', () => {
  for (const ar of [true, false]) {
    const section = guide(defaults, ar).split('<details>')[3].split('</details>')[0]
    const copy = section.replace(/<[^>]*>/g, '')
    assert.match(copy, ar ? /مو مجبور.*الحكم/ : /either joker.*never have to.*Hokom/i)
    assert.match(copy, ar ? /سبيت.*كلفس/ : /spades.*club/i)
    assert.doesNotMatch(copy, ar ? /[a-z]/i : /\p{Script=Arabic}/u)
    assert.doesNotMatch(section, /<a\b|href=|credits/i)
  }
})
