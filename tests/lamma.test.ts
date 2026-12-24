import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/bots'
import { view, winner } from '../src/game/rules'
import { position, positions } from './lamma'

const levels = ['easy', 'normal', 'hard'] as const

for (const [name, setup] of Object.entries(positions)) {
  test('save the joker or ace when playing low is enough · ' + name, () => {
    const game = position(setup)
    const seat = view(game, game.turn)
    const best = winner(seat.trick, setup.trump)
    const partner = best % 2 === seat.seat % 2
    assert.equal(seat.trick.find((p) => p.seat === best)?.card, partner ? 'JB' : 'JR')
    assert.ok(
      seat.legal.some((a) => a.type === 'play' && (partner ? a.card === 'JR' : a.card.startsWith('A'))),
    )
    for (const level of levels) {
      assert.deepEqual(chooseAction(seat, level), { type: 'play', card: setup.low }, level)
    }
  })
}

test('when void in clubs under red, save both the ace and Hokom by discarding the small diamond', () => {
  const game = position({ seed: 88, bids: [5, 0, 0, 0], trump: 'S', plays: '10C JR' })
  const seat = view(game, game.turn)
  assert.ok(seat.legal.some((a) => a.type === 'play' && a.card === 'AD'))
  for (const level of levels) {
    assert.deepEqual(chooseAction(seat, level), { type: 'play', card: '7D' })
  }
})

test('with no side discard left under red, save the ace over a small Hokom', () => {
  const game = position({
    seed: 463,
    bids: [5, 0, 0, 0],
    trump: 'S',
    plays: '8D 7D 9D 6C 8S 7S JS QS 7H 8C 10H 9H 7C 9C KC 10C 8H 9S KH AH QD 10S 10D KD JC JD JH AC JR QC',
  })
  const seat = view(game, game.turn)
  assert.deepEqual(seat.hand, ['6S', 'AD'])
  assert.equal(seat.legal.length, 2)
  for (const level of levels) {
    assert.deepEqual(chooseAction(seat, level), { type: 'play', card: '6S' })
  }
})

test('a black joker lead calls for Hokom, with the ace above black and red above the ace', () => {
  const opening = { bids: [9, 0, 0, 0], trump: 'S' } as const
  const beat = position({ ...opening, seed: 7, plays: 'JB' })
  const save = position({ ...opening, seed: 17, plays: 'JB KS' })
  const voidSeat = position({ ...opening, seed: 87, plays: 'JB 8S' })
  const free = view(voidSeat, voidSeat.turn)
  assert.equal(free.legal.length, 9)
  assert.ok(free.legal.some((a) => a.type === 'play' && a.card === 'JR'))
  for (const level of levels) {
    assert.deepEqual(chooseAction(view(beat, beat.turn), level), { type: 'play', card: 'AS' })
    assert.deepEqual(chooseAction(view(save, save.turn), level), { type: 'play', card: '8S' })
    assert.deepEqual(chooseAction(free, level), { type: 'play', card: '8C' })
  }
})
