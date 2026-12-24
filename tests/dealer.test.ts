import assert from 'node:assert/strict'
import test from 'node:test'
import {
  act,
  createGame,
  defaults,
  nextDealer,
  replay,
  verify,
  view,
  type Action,
  type Options,
} from '../src/game/rules'
import { guide } from '../src/guide'
import { modes, opening, settle } from './dealer'

for (const mode of modes) {
  const { players: n, old } = mode
  const name = old ? 'Old Kout' : `Bo ${n}`

  test(`${name} explains only the active dealer order in the chosen language`, () => {
    for (const ar of [true, false]) {
      const options = { ...defaults, players: n, old, forceDealer: false }
      const text = (trailing: boolean) =>
        guide(options, ar, trailing)
          .split('<details>')
          .at(-2)!
          .replace(/<[^>]+>/g, '')
      const current = text(true)
      const archived = text(false)
      const rule = ar
        ? /التوزيع على الفريق المتأخّر، وأول طلب حق الفريق المتقدّم/
        : /team behind deals and the team ahead gets the first call/
      assert.match(current, rule)
      assert.match(current, ar ? /تعادلتوا/ : /tied/)
      assert.match(current, ar ? /الكل طاف/ : /Everyone said Taf/)
      assert.match(archived, ar ? /القانون القديم/ : /earlier rule/)
      assert.doesNotMatch(archived, rule)
      assert.doesNotMatch(current + archived, ar ? /[a-z]/i : /\p{Script=Arabic}/u)
    }
  })

  test(`${name} keeps the exact seat through two ties and passes one seat on each lead change`, () => {
    let g = opening(mode, mode.run)
    assert.equal(g.dealer, n - 1)
    const unit = old ? 8 : 18
    const scores = [
      [1, 0],
      [1, 1],
      [1, 2],
      [2, 2],
      [3, 2],
    ]
    const dealers = [n - 1, n - 1, 0, 0, 1]
    for (const [i, caller] of [n - 1, 0, 0, n - 1, n - 1].entries()) {
      const result = settle(g, caller)
      assert.equal(result.phase, 'round')
      assert.equal(result.dealer, g.dealer)
      assert.deepEqual(
        result.scores,
        scores[i].map((x) => x * unit),
      )
      for (let seat = 0; seat < n; seat++) assert.equal(nextDealer(view(result, seat)), dealers[i])
      // No seat (including the host) can pick a different dealer in its request.
      const request = { type: 'next' as const, dealer: 2, dealerRule: 'fixed' }
      g = act(result, i % n, request)
      assert.deepEqual(g.log.at(-1), { type: 'next' })
      assert.equal(g.dealer, dealers[i])
      assert.equal(g.turn, (dealers[i] + 1) % n)
      assert.ok(g.scores[g.turn % 2] >= g.scores[g.dealer % 2])
      assert.throws(() => act(g, g.dealer, { type: 'bid', bid: 5 }))
      assert.deepEqual(replay(g.options, g.seed, g.log, g.commitment), g)
    }
  })

  test(`${name} uses cumulative points even if the trailing team just scored, from every seat`, () => {
    const result = settle(opening(mode, mode.hold), n - 1)
    for (let dealer = 0; dealer < n; dealer++) {
      for (const own of [18, 20, 21]) {
        const scores: [number, number] = dealer % 2 ? [20, own] : [own, 20]
        const table = { ...result, scores, dealer, maker: dealer }
        const expected = own > 20 ? (dealer + 1) % n : dealer
        assert.equal(nextDealer(table), expected)
        assert.equal(act(table, 0, { type: 'next' }).dealer, expected)
      }
    }
  })

  test(`${name} keeps the dealer on passes and Hamam, with the right-hand player first and dealer last`, () => {
    for (const seed of [mode.pass, mode.retry]) {
      const g = opening(mode, seed)
      let passed = g
      for (let i = 1; i <= n; i++) {
        assert.equal(passed.turn, (g.dealer + i) % n)
        passed = act(passed, passed.turn, { type: 'bid', bid: 0 })
      }
      assert.equal(passed.maker, -1)
      const next = act(passed, 0, { type: 'next' })
      assert.equal(next.hamam?.count, seed === mode.retry ? 1 : 0)
      assert.equal(next.round, 2)
      assert.deepEqual(next.scores, [0, 0])
      assert.equal(next.dealer, g.dealer)
      assert.equal(next.turn, g.turn)
      assert.notDeepEqual(next.hands, g.hands)
      assert.deepEqual(replay(next.options, seed, next.log, next.commitment), next)
    }
    let forced = createGame({ ...defaults, players: n, old }, mode.hold)
    for (let i = 1; i < n; i++) forced = act(forced, forced.turn, { type: 'bid', bid: 0 })
    assert.equal(forced.turn, forced.dealer)
    assert.throws(() => act(forced, forced.turn, { type: 'bid', bid: 0 }))
    assert.equal(act(forced, forced.turn, { type: 'bid', bid: 5 }).malzoom, true)
  })
}

// Full pre-change v3 receipts, including a passed-out first deal. Pin the
// hashes and plays so an accidental change to the historic cut fails here.
const archives = [
  {
    players: 4,
    old: false,
    seed: 'prior-0',
    hash: 'd9d0d0e5e1b9942de2352e7660fc723dc5b4d61c16f9da86beea2dba3306fbde',
    dealers: [3, 0, 1],
    scores: [36, 0],
    log: '0 0 0 0 / 9 0 0 0 S 10H 7H JH KH / 0 9 0 0 S 8D AD 10C 10D',
  },
  {
    players: 6,
    old: false,
    seed: 'prior-3',
    hash: '6e4b5b670ed42a9268985f0e9c11d405c111ebf9413bbc6bacd33e7a558009e0',
    dealers: [4, 5, 0],
    scores: [36, 0],
    log: '0 0 0 0 0 0 / 0 9 0 0 0 0 S 8H 9H 7H JH 5H 6H / 9 0 0 0 0 0 S 7H 4H 8H 5H 2C 10H',
  },
  {
    players: 4,
    old: true,
    seed: 'prior-45',
    hash: 'e6421ad0bce56a496fb7709bd8ea8e99928e93dfa502b712c9c84214504efb37',
    dealers: [2, 3],
    scores: [31, 0],
    log: '0 0 0 0 / 8 0 0 0 S 8C QC KC 9C KS 10S 7S QS QH 7H 10H JH 9S 7D 8H 10D JD KD AD 8D JC 7C AS AC 8S QD KH 9H JS 10C AH 9D',
  },
] as const

for (const { players, old, seed, hash, dealers, scores, log } of archives) {
  test(`v3 ${seed} still verifies with fixed rotation and the original opening draw`, () => {
    const options: Options = {
      ...defaults,
      players,
      old,
      difficulty: 'normal',
      target: 31,
      timer: 0,
      forceDealer: false,
      bawan: 'never',
    }
    const actions = log.split(' ').map((token): Action => {
      if (token === '/') return { type: 'next' }
      if (token === 'S') return { type: 'trump', suit: token }
      if (token.length === 1) return { type: 'bid', bid: Number(token) }
      return { type: 'play', card: token }
    })
    // Simulate a table paused mid-auction during deployment, then finish
    // through the live transition function with its recorded moves.
    let resumed = replay(options, seed, actions.slice(0, 2), hash)
    for (const action of actions.slice(2)) resumed = act(resumed, resumed.turn, action)
    const seen: number[] = []
    const done = replay(options, seed, actions, hash, (g) => seen.push(g.dealer))
    assert.deepEqual(resumed, done)
    assert.deepEqual(seen, dealers)
    assert.deepEqual(done.scores, scores)
    const current = createGame(options, seed)
    assert.equal(current.dealer, dealers[0])
    assert.deepEqual(current.hands, replay(options, seed, [], hash).hands)
    assert.notEqual(current.commitment, hash)
    for (let seat = 0; seat < players; seat++) {
      const receipt = view(done, seat)
      assert.equal(verify(receipt, hash), true)
      assert.equal(verify({ ...receipt, dealerRule: 'trailing' }, hash), false)
      assert.equal(verify(receipt, current.commitment), false)
    }
  })
}
