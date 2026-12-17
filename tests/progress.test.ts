import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  accountAt, challenge, credit, kuwaitDay, qualifies, reserve, standings, weekOf,
} from '../server/src/ledger'
import { achievements, dailyDeals } from '../src/game/progress'
import { act, createGame, view, type Game, type Result } from '../src/game/rules'

const profile = { name: 'دانة', avatar: 1 }
const day = kuwaitDay(Date.parse('2026-12-19T20:59:59.999Z')) // Saturday night
const epoch = weekOf(day)

function game(change: Partial<Result> = {}, reason: Game['reason'] = 'bawan'): Game {
  const result: Result = {
    round: 1, maker: 0, bid: 9, trump: 'S', malzoom: false, won: [9, 0], made: true,
    team: 0, points: 36, scores: [36, 0], ...change,
  }
  return {
    ...createGame(challenge, 'career'),
    phase: reason ? 'end' : 'round', reason, round: result.round, history: [result], trump: 'S',
    tricks: Array.from({ length: 9 }, () => ['AS', '8S', '9S', 'KS'].map((card, seat) => ({
      seat, card, dead: false,
    }))),
  }
}

test('Kuwaiti day and week roll at local midnight, Sunday, not UTC midnight', () => {
  const at = Date.parse('2026-12-19T21:00:00Z')
  assert.equal(kuwaitDay(at - 1), day)
  assert.equal(kuwaitDay(at), day + 1)
  assert.equal(weekOf(day + 1), epoch + 1)
  assert.equal(weekOf(day + 7), epoch + 1)
  const a = accountAt(profile, day - 1)
  credit(a, game(), 0, 1, [], reserve(a))
  accountAt(profile, day, a)
  assert.equal(a.starts, 0)
  assert.equal(a.stats.weekly, 10)
  const reserved = reserve(a)
  accountAt(profile, day + 1, a)
  credit(a, game(), 0, 1, [], reserved)
  assert.equal(a.stats.weekly, 0)
  assert.equal(a.stats.points, 20)
  assert.equal(a.starts, 0)
})

test('attempts are reserved at the deal, even a loss or an abandoned attempt consumes one', () => {
  const a = accountAt(profile, day)
  assert.equal(reserve(a), epoch)
  for (let i = 1; i < dailyDeals; i++) credit(a, game(), i % 2, 1, [], reserve(a))
  assert.equal(reserve(a), null)
  const extra = credit(a, game(), 0, 1, [], reserve(a))
  assert.equal(extra.points, 0)
  assert.ok(extra.xp)
  assert.equal(a.starts, dailyDeals)
  assert.equal(a.stats.points, 20)
  assert.equal(a.stats.weekly, 20)
  assert.equal(a.stats.played, dailyDeals)
})

test('no credit for an abandoned, passed-out, bot-played or late-joined deal', () => {
  const full = game()
  const active = { bid: true, plays: 7, counted: 0 }
  assert.equal(qualifies(undefined, full), false)
  assert.equal(qualifies(active, { ...full, tricks: [] }), false)
  assert.equal(qualifies(active, full), true)
  assert.equal(qualifies({ ...active, bid: false }, full), false)
  assert.equal(qualifies({ ...active, plays: 6 }, full), false)
  const late = accountAt(profile, day)
  credit(late, game({ round: 5 }), 0, 2, [], null)
  assert.equal(late.stats.played, 0)
  assert.equal(late.stats.wins, 0)
  assert.equal(late.stats.deals, 1)
})

test('a broken sweep on trick one earns credit only after a manual call and play', () => {
  for (const old of [false, true]) {
    // Both real shuffles put the first trick in the opponents' hands.
    let g = createGame({ ...challenge, old }, old ? 'short-0' : 'short-3')
    const present = { bid: true, plays: 1, counted: 0 }
    for (let i = 0; i < 9; i++) {
      assert.equal(qualifies(present, g), false)
      const choices = view(g, g.turn).legal
      g = act(g, g.turn, g.bid ? choices[0] : choices.at(-1)!)
    }
    assert.equal(g.phase, 'round')
    assert.equal(g.tricks.length, 1)
    assert.equal(g.history[0].made, false)
    assert.equal(g.history[0].points, old ? 8 : 18)
    assert.equal(qualifies(present, g), true)
    assert.equal(qualifies({ ...present, bid: false }, g), false)
    assert.equal(qualifies({ ...present, plays: 0 }, g), false)
    assert.equal(qualifies(present, { ...g, phase: 'play' }), false)
    assert.equal(qualifies(present, { ...g, history: [] }), false)
    const a = accountAt(profile, day)
    const won = credit(a, g, g.history[0].team, 1, [], null)
    assert.equal(won.xp, 15)
    assert.equal(a.stats.deals, 1)
    assert.equal(a.stats.played, 0)
    assert.equal(a.stats.points, 0)
  }
})

test('a short deal counts every manual card up to the usual minimum of seven', () => {
  for (let n = 2; n <= 9; n++) {
    const g = game({ won: [n - 1, 1], made: false, team: 1 }, null)
    g.tricks = g.tricks.slice(0, n)
    const present = { bid: true, plays: Math.min(n, 7), counted: 0 }
    assert.equal(qualifies(present, g), true)
    assert.equal(qualifies({ ...present, plays: present.plays - 1 }, g), false)
  }
})

test('private XP stops at twenty credited deals, challenge points stay separate', () => {
  const a = accountAt(profile, day)
  const first = credit(a, game(), 0, 1, [], null)
  assert.equal(first.xp, 25)
  assert.equal(first.previousLevel, 1)
  assert.equal(a.stats.tricks, 9)
  assert.equal(a.stats.made, 1)
  assert.equal(a.stats.bawan, 1)
  for (let i = 1; i < 20; i++) credit(a, game(), 0, 1, [], null)
  assert.equal(a.stats.points, 0)
  assert.equal(a.stats.weekly, 0)
  assert.equal(a.stats.xp, 500)
  assert.equal(a.stats.level, 6)
  const extra = credit(a, game(), 0, 1, [], reserve(a))
  assert.equal(extra.xp, 0)
  assert.equal(extra.points, 10)
})

test('personal calls, team wins, streaks, distinct contacts and all eight milestones', () => {
  const a = accountAt(profile, day)
  const first = credit(a, game(), 2, 1, ['b'], null)
  assert.equal(a.stats.tricks, 0)
  assert.equal(a.stats.bids, 0)
  assert.equal(a.stats.bawan, 0)
  assert.deepEqual(first.achievements, ['debut', 'win', 'circle'])
  const next = credit(a, game({ bid: 7 }, 'kout'), 0, 1, ['c', 'b'], null)
  assert.deepEqual(next.achievements, ['kout'])
  assert.deepEqual(a.friends, ['c', 'b'])
  const third = credit(a, game(), 0, 1, ['b'], null)
  assert.deepEqual(third.achievements, ['sweep', 'streak'])
  assert.deepEqual(a.friends, ['b', 'c'])
  credit(a, game(), 1, 1, [], null)
  assert.equal(a.stats.streak, 0)
  assert.equal(a.stats.best, 3)
  for (let i = 0; i < 96; i++) credit(a, game(), 0, 1, [String(i)], null)
  assert.deepEqual(a.stats.achievements.toSorted(), achievements.toSorted())
  assert.equal(a.friends.length, 50)
  assert.equal(a.friends[0], '95')
  const again = credit(a, game(), 0, 1, [], null)
  assert.deepEqual(again.achievements, [])
})

test('ties share rank, exact place outside top 20, zero scores only shown among friends', () => {
  const scores = Array.from({ length: 100 }, (_, i) => ({ owner: String(i), points: i - i % 2 }))
  const board = standings(scores, '3', 2)
  assert.equal(board.length, 21)
  assert.deepEqual(board.slice(0, 4).map(row => row.rank), [1, 1, 3, 3])
  assert.deepEqual(board.at(-1), { owner: '3', rank: 97, points: 2 })
  assert.deepEqual(standings(scores.toReversed(), '3', 2), board)
  assert.equal(standings(scores, '99', 98).length, 20)
  assert.equal(standings(scores, '0', 0).length, 20)
  assert.deepEqual(standings(scores.slice(0, 2), '0', 0), [])
  assert.equal(standings(scores.slice(0, 2), '0', 0, 10, true).length, 2)
})
