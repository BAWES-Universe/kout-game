import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { observe, verified } from '../src/audit'
import { chooseAction } from '../src/game/bots'
import { act, createGame, defaults, replay, view, type Action, type Options } from '../src/game/rules'
import { HAMAM_MS, type Snapshot } from '../src/session'
import { hasSave, solo } from '../src/solo'
import { modes, opening as dealerOpening, settle } from './dealer'
import { partnerAce } from './optional'
import { save } from './yikhees'

const key = 'kout.solo.v1'
const profile = { name: 'Noura', avatar: 2 }
const seed = '0'.repeat(64)
// Preserve the level bound into the recorded games below.
const options: Options = { ...defaults, difficulty: 'normal', timer: 0, target: 31, bawan: 'never' }

function storage(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const items = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, value: string) => items.set(k, value),
      removeItem: (k: string) => items.delete(k),
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  return items
}

const bids = (...values: number[]): Action[] => values.map((bid) => ({ type: 'bid', bid }))
const cards = (plays: string): Action[] => plays.split(' ').map((card) => ({ type: 'play', card }))

// Seat 1 calls nine twice. Each call breaks on the first hand, but
// Diwaniya played out the entire first deal before awarding the 18.
const opening: Action[] = [...bids(0, 9, 0, 0), { type: 'trump', suit: 'S' }, ...cards('10S 7S 8S JR')]
const second: Action[] = [
  { type: 'next' },
  ...bids(9, 0, 0, 0),
  { type: 'trump', suit: 'S' },
  ...cards('9S JB 6S QS'),
]
const legacy = [
  ...opening,
  ...cards(
    '10D AD KD 8D JC 8C 6C 9S 9D JD 7D QD AC QH 10C QC 7C JS 9C KC JH 7H 8H AH JB AS QS 6S KS 10H 9H KH',
  ),
  ...second,
]

test('Continue shows a newly decided Diwaniya result exactly once without claiming prior observations', async (t) => {
  const items = storage(t)
  items.set(key, JSON.stringify({ seed, options, log: legacy }))
  const seen: Snapshot[] = []
  const resume = () => solo(defaults, profile, (snapshot) => seen.push(snapshot), 'resume')
  assert.equal(hasSave(), true)
  resume().close()
  await Promise.resolve()
  assert.equal(seen.length, 0)
  assert.equal(hasSave(), true)

  const session = resume()
  t.after(() => session.close())
  await Promise.resolve()
  assert.equal(seen.length, 1)
  const snapshot = seen[0]
  assert.equal(snapshot.view.phase, 'end')
  assert.deepEqual(snapshot.view.scores, [36, 0])
  assert.equal(snapshot.view.hand.length, 8)
  assert.deepEqual(snapshot.view.legal, [])
  assert.equal(snapshot.deadline, 0)
  observe(snapshot)
  assert.equal(verified(snapshot), false)
  assert.equal(items.has(key), false)
  assert.equal(hasSave(), false)
})

test('Continue rejects already finished games and invalid saves, and preserves current in-progress saves', (t) => {
  const items = storage(t)
  // Recorded by the fixed-rotation v3 engine.
  const commitment = '1b097d137f7e26a65ceb27479b3f2886d52a38956c2ab39631df90f0e869df40'
  const log = [...opening, ...second]
  const playedOut = [
    ...legacy,
    ...cards(
      'KD 10D QD 7D KC JC JR 6C 7H AS QH 9H 8C 9C AC 7C KS JS 8S 7S 8D 10H AD JD QC AH 10C 8H 9D JH 10S KH',
    ),
  ]
  assert.equal(replay(options, seed, log, commitment).phase, 'end')
  assert.equal(replay(options, seed, playedOut).phase, 'end')
  for (const save of [
    { seed, options, log, commitment },
    { seed, options, log: playedOut },
    { seed, options, log: legacy, commitment: 'bad' },
    { seed, options, log: [...legacy, { type: 'play', card: 'invalid' }] },
  ]) {
    items.set(key, JSON.stringify(save))
    assert.equal(hasSave(), false)
  }
  items.set(key, JSON.stringify({ seed, options, log: log.slice(0, -1), commitment }))
  assert.equal(hasSave(), true)
  items.set(key, JSON.stringify({ seed, options, log: [...legacy, ...cards('KD')] }))
  assert.equal(hasSave(), true)
})

for (const [players, hex] of [
  [4, '1f54'],
  [6, 'cd'],
] as const) {
  test(`Bo ${players} solo Hamam blocks bids, resumes once and gives the human a full clock`, async (t) => {
    const items = storage(t)
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
    const g = createGame({ ...defaults, players, timer: 3 }, hex.padStart(64, '0'))
    assert.equal(g.turn, 0)
    items.set(
      key,
      JSON.stringify({
        options: g.options,
        seed: g.seed,
        log: [],
        commitment: g.commitment,
        announcing: true,
      }),
    )
    const seen: Snapshot[] = []
    const resume = () => solo(defaults, profile, (s) => seen.push(s), 'resume')
    const current = () => seen.at(-1)!
    const first = resume()
    await Promise.resolve()
    assert.deepEqual(current().hamam, { count: players === 4 ? 1 : 2, yours: players === 4 })
    assert.equal(current().deadline, 0)
    assert.deepEqual(current().view.legal, [])
    assert.deepEqual(current().view.hand, g.hands[0])
    first.act({ type: 'bid', bid: 5 })
    t.mock.timers.tick(HAMAM_MS - 1)
    assert.equal(seen.length, 1)
    first.close()

    const second = resume()
    await Promise.resolve()
    assert.deepEqual(current(), seen[0])
    t.mock.timers.tick(HAMAM_MS)
    assert.equal(seen.length, 3)
    assert.equal(current().hamam, undefined)
    assert.equal(current().deadline, Date.now() + 1800 + 3000)
    assert.deepEqual(current().view.hand, g.hands[0])
    assert.equal(current().view.round, 1)
    second.close()

    const third = resume()
    await Promise.resolve()
    assert.equal(current().hamam, undefined)
    third.act({ type: 'bid', bid: 5 })
    assert.equal(current().view.bids[0], 5)
    third.close()
  })
}

test('an older tab cannot overwrite current practice and lesson saves', async (t) => {
  const items = storage(t)
  const oldMatch = JSON.stringify({ seed, options, log: opening })
  const current = createGame(options, 'first-v3')
  items.set(key, JSON.stringify({ seed: current.seed, options, log: [], commitment: current.commitment }))
  const resume = () => solo(defaults, profile, () => {}, 'resume')
  assert.ok(hasSave())
  assert.ok(items.has(key), 'probing for Continue must not migrate storage')
  const session = resume()
  await Promise.resolve()
  session.close()
  assert.equal(items.has(key), false)
  const saved = items.get('kout.solo.v6')!
  assert.equal(JSON.parse(saved).commitment, current.commitment)
  const lesson = solo(options, profile, () => {}, 'lesson')
  await Promise.resolve()
  lesson.close()
  const practice = items.get('kout.lesson.v6')!
  assert.ok(practice)
  items.set(key, oldMatch)
  items.set('kout.solo.v3', oldMatch)
  items.delete('kout.lesson.v1')
  items.delete('kout.lesson.v3')
  items.delete('kout.lesson.v4')
  items.delete('kout.lesson.v5')
  assert.equal(items.get('kout.lesson.v6'), practice)
  const seen: Snapshot[] = []
  const back = solo(defaults, profile, (s) => seen.push(s), 'resume')
  await Promise.resolve()
  assert.equal(seen[0].view.commitment, current.commitment)
  back.close()
})

test('a previous build’s red opening on eight resumes from v3 without changing its commitment', async (t) => {
  const items = storage(t)
  const previous = {
    seed: 'yk-18',
    options: { ...defaults, timer: 0, jokerLead: 'standard', difficulty: 'normal' },
    commitment: '2da88e5297a6ef8e694dde975f6cc3dfa77d92b25e1cca172f853ecc2c434483',
    log: [...bids(8, 0, 0, 0), { type: 'trump', suit: 'S' }, ...cards('JR')],
  }
  items.set('kout.solo.v3', JSON.stringify(previous))
  assert.ok(hasSave())
  assert.ok(items.has('kout.solo.v3'))
  const seen: Snapshot[] = []
  const resume = () => solo(defaults, profile, (s) => seen.push(s), 'resume')
  const old = resume()
  await Promise.resolve()
  old.close()
  assert.equal(items.has('kout.solo.v3'), false)
  assert.equal(JSON.parse(items.get('kout.solo.v6')!).commitment, previous.commitment)
  assert.equal(seen[0].view.options.difficulty, 'normal')
  assert.deepEqual(seen[0].view.trick, [{ seat: 0, card: 'JR', dead: false }])

  // A still-open Hamam tab saves again. Continue sticks to the migrated match.
  items.set('kout.solo.v3', JSON.stringify({ ...previous, log: [] }))
  const again = resume()
  await Promise.resolve()
  again.close()
  assert.deepEqual(seen[1].view, seen[0].view)
})

for (const players of [4, 6] as const) {
  test(`Bo ${players} · solo accepts the low club and retains the joker on resume`, async (t) => {
    const items = storage(t)
    const previous = save(partnerAce(players))
    items.set('kout.solo.v4', previous)
    const seen: Snapshot[] = []
    const resume = () => solo(defaults, profile, (s) => seen.push(s), 'resume')
    const first = resume()
    t.after(() => first.close())
    await Promise.resolve()
    assert.equal(seen[0].view.legal.length, 5)
    const card = players === 4 ? '7C' : '8C'
    first.act({ type: 'play', card })
    first.close()
    assert.equal(items.has('kout.solo.v4'), false)
    // An open tab from before the fix cannot replay a saved discard.
    // Even if it writes again, Continue keeps our new line.
    items.set('kout.solo.v4', previous)
    const next = resume()
    t.after(() => next.close())
    await Promise.resolve()
    assert.equal(seen.length, 3)
    assert.deepEqual(seen[2].view, seen[1].view)
    assert.equal(seen[2].view.trick.at(-1)?.card, card)
    assert.ok(seen[2].view.hand.includes(players === 4 ? 'JR' : 'JB'))
  })
}

test('Continue keeps new dealer order across reloads and preserves fixed rotation in a v5 save', async (t) => {
  const items = storage(t)
  const seen: Snapshot[] = []
  const resume = () => solo(defaults, profile, (s) => seen.push(s), 'resume')
  const old = replay(
    { ...options, forceDealer: false },
    'prior-0',
    bids(0, 0, 0, 0),
    'd9d0d0e5e1b9942de2352e7660fc723dc5b4d61c16f9da86beea2dba3306fbde',
  )
  for (const legacy of [true, false]) {
    items.clear()
    items.set('kout.solo.v5', save(old))
    if (!legacy) items.set('kout.solo.v6', save(settle(dealerOpening(modes[0], modes[0].hold), 3)))
    const session = resume()
    await Promise.resolve()
    assert.equal(seen.at(-1)!.view.dealer, 3)
    session.act({ type: 'next' })
    session.close()
    assert.equal(seen.at(-1)!.view.dealer, legacy ? 0 : 3)
    assert.equal(items.has('kout.solo.v5'), false)
    assert.ok(items.has('kout.solo.v6'))
    const again = resume()
    await Promise.resolve()
    again.close()
    const { round, dealer, turn, dealerRule } = seen.at(-1)!.view
    assert.equal(round, 2)
    assert.equal(dealer, legacy ? 0 : 3)
    assert.equal(turn, legacy ? 1 : 0)
    assert.equal(dealerRule, legacy ? undefined : 'trailing')
  }
})

test('Continue recovers moves made in an old tab after migration, including lessons', async (t) => {
  const items = storage(t)
  const commitment = 'd9d0d0e5e1b9942de2352e7660fc723dc5b4d61c16f9da86beea2dba3306fbde'
  const previous = (log: Action[]) =>
    JSON.stringify({ seed: 'prior-0', options: { ...options, forceDealer: false }, commitment, log })
  const resume = async () => {
    const seen: Snapshot[] = []
    const session = solo(defaults, profile, (s) => seen.push(s), 'resume')
    await Promise.resolve()
    session.close()
    return seen[0].view
  }
  for (const kind of ['solo', 'lesson']) {
    items.clear()
    const old = 'kout.' + kind + '.v5'
    const current = 'kout.' + kind + '.v6'
    items.set(old, previous(bids(0)))
    assert.equal((await resume()).turn, 1)
    assert.ok(items.has(current))
    assert.ok(!items.has(old))
    for (const bad of [
      previous(bids(5, 0)), // valid but divergent
      previous(bids(0, 12)), // impossible continuation
      save(settle(dealerOpening(modes[0], modes[0].hold), 3)),
      '{',
    ]) {
      items.set(old, bad)
      assert.equal((await resume()).turn, 1)
    }
    const longer = [...bids(0, 0, 0, 0), { type: 'next' } as const]
    items.set(old, previous(longer))
    assert.ok(hasSave())
    assert.ok(items.has(old))
    const next = await resume()
    assert.equal(next.round, 2)
    assert.equal(next.dealer, 0)
    assert.equal(next.commitment, commitment)
    assert.deepEqual(JSON.parse(items.get(current)!).log, longer)
    assert.ok(!items.has(old))
    assert.deepEqual(await resume(), next)
  }
})

for (const mode of [
  { players: 4, old: false, seed: 'ustad-0' },
  { players: 6, old: false, seed: 'ustad-5' },
  { players: 4, old: true, seed: 'ustad-0' },
] as const) {
  const { players, old, seed } = mode
  test(`${old ? 'Old Kout' : 'Bo ' + players} schedules Expert from seat views and honors saved levels`, async (t) => {
    const items = storage(t)
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
    t.mock.method(Math, 'random', () => 0.5)
    assert.equal(defaults.difficulty, 'hard')
    for (const difficulty of [defaults.difficulty, 'normal', 'easy'] as const) {
      let game = createGame({ ...defaults, players, old, difficulty, timer: 0 }, seed)
      assert.equal(game.turn, 1)
      items.set('kout.solo.v6', save(game))
      const states: Snapshot[] = []
      const session = solo(defaults, profile, (s) => states.push(s), 'resume')
      await Promise.resolve()
      // Reconstruct the auction and first hand with the same seat-only
      // information. No reference to the real game reaches chooseAction.
      while (!game.tricks.length) {
        assert.deepEqual(states.at(-1)!.view, view(game, 0))
        const v = view(game, game.turn)
        if (game.turn === 0) {
          session.act(v.legal[0])
          game = act(game, 0, v.legal[0])
        } else {
          const expected = chooseAction(v, difficulty)
          t.mock.timers.tick(game.log.length ? 1050 : 2850)
          game = act(game, game.turn, expected)
        }
      }
      assert.deepEqual(states.at(-1)!.view, view(game, 0))
      assert.deepEqual(JSON.parse(items.get('kout.solo.v6')!).log, game.log)
      session.close()
    }
  })
}

test('Expert precomputes one seat only, ignores late replies and never moves after close', async (t) => {
  const items = storage(t)
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  t.mock.method(Math, 'random', () => 0.5)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'Worker', previous)
    else Reflect.deleteProperty(globalThis, 'Worker')
  })
  const requests: unknown[] = []
  let stopped = 0
  let reply: (turn: number, action: Action) => void
  class WorkerStub {
    onmessage!: (message: { data: { turn: number; action: Action } }) => void
    postMessage(message: unknown) {
      requests.push(structuredClone(message))
      reply = (turn, action) => this.onmessage({ data: { turn, action } })
    }
    terminate() {
      stopped++
    }
  }
  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: WorkerStub })
  const game = createGame({ ...defaults, timer: 0 }, 'ustad-0')
  const saved = save(game)
  items.set('kout.solo.v6', saved)
  const states: Snapshot[] = []
  const session = solo(defaults, profile, (s) => states.push(s), 'resume')
  await Promise.resolve()
  assert.deepEqual(requests, [{ turn: 0, seat: view(game, 1) }])
  // Use a distinct legal bid to confirm that the timer consumes the prepared reply.
  const prepared: Action = { type: 'bid', bid: 5 }
  reply!(0, prepared)
  assert.equal(states.length, 1)
  t.mock.timers.tick(2850)
  const next = act(game, 1, prepared)
  assert.deepEqual(states.at(-1)!.view, view(next, 0))
  const seat = view(next, 2)
  assert.deepEqual(requests[1], { turn: 1, seat })
  // A duplicate for turn zero would now be illegal. With no timely answer
  // for turn one, use the very same policy as the worker at the deadline.
  reply!(0, prepared)
  t.mock.timers.tick(1050)
  assert.deepEqual(states.at(-1)!.view, view(act(next, 2, chooseAction(seat, 'hard')), 0))
  session.close()
  assert.equal(stopped, 1)
  reply!(2, prepared)
  t.mock.timers.tick(10000)
  assert.equal(states.length, 3)
})
