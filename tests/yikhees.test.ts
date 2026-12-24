import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/bots'
import {
  act,
  createGame,
  defaults,
  isJoker,
  lead,
  legalCards,
  playOf,
  replay,
  verify,
  view,
  winner,
  type Action,
  type Game,
  type Options,
} from '../src/game/rules'
import { guide } from '../src/guide'
import { deal, opening } from './yikhees'

const levels = ['easy', 'normal', 'hard'] as const
const play = (g: Game, card: string) => act(g, g.turn, { type: 'play', card })

function finish(g: Game) {
  while (g.phase === 'play') g = act(g, g.turn, view(g, g.turn).legal[0])
  return g
}

for (const players of [4, 6] as const) {
  test(`Bo ${players} · only Bawan callers can lead, even when all high Hokom cards are gone`, () => {
    const openingHand = opening(players, 8)
    const hand = openingHand.hands[0]
    assert.equal(openingHand.options.jokerLead, 'bawan')
    assert.equal(hand.filter(isJoker).length, 2)
    const honors = ['AS', 'KS', 'QS', 'JS'].map((card, seat) => ({ card, seat, dead: false }))
    for (const bid of [5, 6, 7, 8, 9]) {
      for (const tricks of [[], [honors]]) {
        for (let seat = 0; seat < players; seat++) {
          const g = { ...openingHand, tricks, turn: seat, bid, maker: 1 }
          const ctx = { ...g, hand, seat }
          const allowed = bid === 9 && seat % 2 === 1
          assert.deepEqual(legalCards(ctx), allowed ? hand : hand.filter((c) => !isJoker(c)))
          for (const card of ['JR', 'JB']) {
            assert.equal(playOf(ctx, card).dead, !allowed)
            const forced = { ...ctx, hand: [card] }
            assert.deepEqual(legalCards(forced), [card])
            assert.equal(playOf(forced, card).dead, !allowed)
          }
        }
      }
    }
    for (const card of ['JR', 'JB']) {
      assert.throws(() => play(openingHand, card), /Illegal action/)
      const live = play(opening(players, 9), card)
      assert.equal(lead(live.trick, 'S'), 'S')
      assert.equal(winner(live.trick, 'S'), 0)
    }
    for (const level of levels) {
      const move = chooseAction(view(openingHand, 0), level)
      assert.ok(move.type === 'play' && !isJoker(move.card))
    }
  })

  test(`Bo ${players} · two forced jokers die, next card sets suit and only a live card scores`, () => {
    const g = opening(players, 5)
    assert.deepEqual(g.won, [4, 4])
    assert.equal(g.turn, 0)
    for (const high of ['AS', 'KS', 'QS', 'JS']) assert.ok(g.tricks.flat().some((p) => p.card === high))
    const first = g.hands[0][0]
    const second = g.hands[1][0]
    assert.ok(isJoker(first) && isJoker(second))
    const a = play(g, first)
    const b = play(a, second)
    for (const state of [a, b]) {
      assert.ok(state.trick.every((p) => p.dead))
      assert.equal(lead(state.trick, 'S'), null)
      assert.equal(winner(state.trick, 'S'), -1)
    }
    const c = play(b, b.hands[2][0])
    assert.equal(lead(c.trick, 'S'), c.trick[2].card.at(-1))
    assert.equal(winner(c.trick, 'S'), 2)
    const done = finish(c)
    const won = winner(done.tricks[8], 'S')
    assert.equal(won, players === 4 ? 3 : 4)
    assert.deepEqual(done.scores, players === 4 ? [0, 5] : [10, 0])
    assert.equal(done.history[0].team, won % 2)
    assert.deepEqual(replay(done.options, done.seed, done.log, done.commitment), done)
  })

  test(`Bo ${players} · every bot level cashes a winning reply and leads a live final card`, () => {
    // Pin the original lines. A now-optional joker earlier in the deal
    // changes who leads the eighth hand if we always take the first plain card.
    const lines =
      players === 4
        ? ([
            [
              189,
              '10H 7H QH 9H QS KS 9S 6S 10D 7D KD 9D QC KC 8C AC JH 8H AS KH 6C 10C 7C 8S 7S JR QD 10S AD JD 9C',
            ],
            [
              337,
              'AC 10C JC 9C 8H QH 9H 10H 7C 9S 8C 6C 7D QD 10D AD 9D KD JD KS JS QS 7S AS 10S JB 6S 7H QC 8D KH',
            ],
          ] as const)
        : ([
            [
              279,
              'JC 9C 5C 8C AC 10C 2S AS 6S KS 9S 7S JD 7D 2D 5D 6D 9D KH AH 10H 7H 5H QH 4C 8S 2H 2C 3C 6C 10S 4S JS 5S 6H JR 7C 4D KD KC 3D QC 3H 9H 10D 4H JH',
            ],
            [
              361,
              '9H 7H 10H 8H AH JH 2C KC 7C 3C 10C 6C 10S JS 4S 6S 9S 5C 7S 8D 5S JB 9D 8S 2D 5D AD QC 3D QH 7D 9C KD 3S QD 10D 4H 2H 5H 4D KH 6H 2S JC KS 3H 8C',
            ],
          ] as const)
    for (const [i, [id, line]] of lines.entries()) {
      const g = line.split(' ').reduce(play, deal(players, id, 5))
      const seat = view(g, g.turn)
      const team = g.turn % 2
      const joker = i === 0 ? 'JB' : 'JR'
      assert.deepEqual(seat.hand.filter(isJoker), [joker])
      const ordinary = seat.hand.find((c) => !isJoker(c))!
      const lost = finish(play(g, ordinary))
      assert.equal(lost.tricks[8][0].dead, true)
      assert.equal(lost.won[team], 4)
      for (const level of levels) {
        const move = chooseAction(seat, level)
        assert.deepEqual(move, { type: 'play', card: joker })
        const won = finish(act(g, seat.seat, move))
        assert.equal(won.tricks[8][0].dead, false)
        assert.equal(won.won[team], 5)
      }
    }
  })

  test(`Bo ${players} · keep the maker behind a winning ace when the Hokom ace can still cut`, () => {
    // Our team needs one more. We can take it now or after the cut.
    // The red joker is gone. The next opponent holds the unseen Hokom ace.
    const line =
      players === 4
        ? 'QC 8C 6C JC QH JH 8H 7C 9D QD 10D 8D 9S 8S 10S KS 9H 10H 7H 7S 10C KH AC KC JS QS JR 6S KD JD'
        : '6D KD QD 10D 7D 4D 8H 5H 7H 3H QH JH 2C KC 8C 9C JC 7C QS 6S 4S JS 2S 9S 6H 10H JR 10S 9H 5C 4H KS 3D 7S 2H AH 6C 4C 3C 5D QC AC 8D JD'
    let g = deal(players, players === 4 ? 793 : 36677, 5)
    for (const card of line.split(' ')) g = play(g, card)
    const seat = view(g, g.turn)
    assert.deepEqual(seat.hand, ['JB', 'AD'])
    assert.equal(finish(play(play(g, 'JB'), 'AS')).won[seat.seat % 2], 4)
    assert.equal(finish(play(play(g, 'AD'), 'AS')).won[seat.seat % 2], 5)
    for (const level of levels) {
      assert.deepEqual(chooseAction(seat, level), { type: 'play', card: 'AD' })
    }
  })

  test(`Bo ${players} · keep red if both are stranded and never waste a reply on a dead lead`, () => {
    const g = deal(players, players === 4 ? 44 : 236, 5, players * 7)
    assert.deepEqual(g.hands[g.turn].slice().sort(), ['JB', 'JR'])
    for (const level of levels) {
      assert.deepEqual(chooseAction(view(g, g.turn), level), { type: 'play', card: 'JB' })
      const a = play(g, 'JB')
      // Give the next seat a choice of a live card or the other joker.
      const hand = [a.hands[a.turn][0], 'JR']
      const ctx = { ...view(a, a.turn), hand }
      const legal: Action[] = legalCards(ctx).map((card) => ({ type: 'play', card }))
      assert.equal(playOf(ctx, 'JR').dead, true)
      assert.deepEqual(chooseAction({ ...ctx, legal }, level), { type: 'play', card: hand[0] })
      const live = playOf(ctx, hand[0])
      assert.equal(playOf({ ...ctx, trick: [...ctx.trick, live] }, 'JR').dead, false)
    }
  })
}

test('a real pre-change receipt with red on eight still verifies, but cannot opt a new table out', () => {
  const old: Options = { ...defaults, timer: 0, target: 31, jokerLead: 'standard', difficulty: 'normal' }
  const hash = 'aa264f59216fdb3b76d05697c1705109427bfa00ea7abbc54e0f58968833adc1'
  const log: Action[] = []
  for (const [bid, suit, cards] of [
    [8, 'S', 'JR 9S 9D QS JD 7D 10D AD 7H JH QD 8H 8C KC 7C 6C'],
    [9, 'C', 'AH 7H JB JH AC JC 9C 8C 6C 7S QC KC'],
    [9, 'C', 'AC QC JC 7C KS 10S 7S QS JS JB KH JR'],
  ] as const) {
    if (log.length) log.push({ type: 'next' })
    for (const n of [bid, 0, 0, 0]) log.push({ type: 'bid', bid: n })
    log.push({ type: 'trump', suit })
    for (const card of cards.split(' ')) log.push({ type: 'play', card })
  }
  const archived = replay(old, 'yk-18', log, hash)
  assert.deepEqual(archived.scores, [18, 34])
  assert.ok(verify(view(archived, 0), hash))
  for (const jokerLead of ['standard', 'bid', 'all', 'ace'] as const) {
    const fresh = createGame({ ...old, jokerLead }, archived.seed)
    assert.equal(fresh.options.jokerLead, 'bawan')
    assert.throws(() => replay(fresh.options, fresh.seed, log, hash), /Invalid commitment/)
    assert.throws(() => replay(fresh.options, fresh.seed, log, fresh.commitment), /Illegal action/)
  }
})

test('both guides explain the dead lead in one language and Old Kout omits it', () => {
  for (const ar of [false, true]) {
    const section = guide(defaults, ar).split('<details>')[3].split('</details>')[0]
    const copy = section.replace(/<[^>]*>/g, '')
    assert.match(copy, ar ? /باون.*8.*يخيس.*يخيس بعد/s : /Bawan.*8.*dies.*dies too/s)
    assert.doesNotMatch(copy, ar ? /[a-z]/i : /\p{Script=Arabic}/u)
    assert.doesNotMatch(section, /<a\b|href=|credit/i)
    assert.doesNotMatch(guide({ ...defaults, old: true }, ar), /يخيس|joker/i)
  }
})
