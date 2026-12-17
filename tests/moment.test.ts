import assert from 'node:assert/strict'
import test from 'node:test'
import { createGame, defaults, view, type Result } from '../src/game/rules'
import { deficit, moment, momentTitle } from '../src/moment'
import type { Snapshot } from '../src/session'

const deal: Result = {
  round: 2,
  maker: 0,
  bid: 7,
  trump: 'H',
  malzoom: false,
  won: [7, 1],
  made: true,
  team: 0,
  points: 7,
  scores: [7, 0],
}

function table(
  seat: number,
  result: Partial<Result> = {},
  reason: Snapshot['view']['reason'] = null,
): Snapshot {
  const v = view(createGame(defaults, 'ab'.repeat(32)), seat)
  v.phase = reason ? 'end' : 'round'
  v.reason = reason
  v.history = [{ ...deal, ...result }]
  return { view: v, players: [], deadline: 0, code: null, reaction: null }
}

test('Kout and Bawan keep their own celebrations, whichever side is looking', () => {
  for (const seat of [0, 1, 2, 3]) {
    assert.equal(moment(table(seat, { scores: [51, 0] }, 'kout')), 'kout')
    for (const reason of [null, 'target', 'bawan'] as const)
      assert.equal(moment(table(seat, { bid: 9 }, reason)), 'bawan')
  }
})

test('a comeback needs a match win after trailing by at least ten, measured from this seat', () => {
  const s = table(3, { team: 1, scores: [96, 103] }, 'target')
  s.view.history.unshift({ ...deal, scores: [90, 81] })
  assert.equal(moment(s), 'win')
  s.view.history.unshift({ ...deal, scores: [84, 74] })
  assert.equal(deficit(s), 10)
  assert.equal(moment(s), 'comeback')
  s.view.seat = 2
  assert.equal(moment(s), 'loss')
  s.view.seat = 1
  s.view.phase = 'round'
  assert.equal(moment(s), 'big')
})

test('seven is the big-call threshold and a broken Bawan is never a sweep', () => {
  assert.equal(moment(table(0, { maker: -1, team: -1, bid: 0 })), 'pass')
  for (const bid of [5, 6, 7, 8, 9]) {
    assert.equal(moment(table(0, { bid, made: false, team: 1 })), bid >= 7 ? 'break' : 'miss')
    if (bid < 9) assert.equal(moment(table(1, { bid })), bid >= 7 ? 'big' : 'made')
  }
  assert.equal(momentTitle('kout', true, 'باب'), 'كوت!')
  assert.equal(momentTitle('bawan', true, 'باون'), 'باون!')
})
