import assert from 'node:assert/strict'
import test from 'node:test'
import { botPlayers, chooseAction } from '../src/game/bots'
import {
  act, createGame, deck, defaults, view, type Card, type Game, type Options, type Play,
} from '../src/game/rules'
import { hasSave, solo } from '../src/solo'
import { HAMAM_MS, type Snapshot } from '../src/session'

const levels = ['easy', 'normal', 'hard'] as const

test('bot seats keep distinct portraits when the host changes avatar', () => {
  for (let avatar = 0; avatar < 8; avatar++) {
    const others = botPlayers({ ...defaults, players: 6 }, avatar).slice(1)
    assert.equal(new Set([avatar, ...others.map(p => p.avatar)]).size, 6)
  }
})

function opening(hand: Card[]) {
  const game = createGame(defaults, 'auction')
  const rest = deck(defaults).filter(card => !hand.includes(card))
  game.hands = [hand, rest.slice(0, 9), rest.slice(9, 18), rest.slice(18)]
  return { ...game, turn: 0, dealer: 3 }
}

test('a weak hand passes, obeys malzoom and leaves a partner’s contract alone', () => {
  const weak = opening(['6S', '7S', '8S', '7H', '8H', '7D', '8D', '6C', '7C'])
  for (const level of ['normal', 'hard'] as const) {
    assert.deepEqual(chooseAction(view(weak, 0), level), { type: 'bid', bid: 0 })
    const forced = { ...weak, dealer: 0, malzoom: true, bids: [null, 0, 0, 0] }
    assert.deepEqual(chooseAction(view(forced, 0), level), { type: 'bid', bid: 5 })
    const support = { ...forced, malzoom: false, maker: 2, bid: 6, bids: [null, 0, 6, 0] }
    assert.deepEqual(chooseAction(view(support, 0), level), { type: 'bid', bid: 0 })
  }
})

test('an unbeatable holding calls bawan and names its long suit', () => {
  const strong = opening(['JR', 'JB', 'AS', 'KS', 'QS', 'JS', '10S', '9S', '8S'])
  const caller = { ...strong, maker: 0, bid: 9, phase: 'trump' as const }
  for (const level of levels) {
    assert.deepEqual(chooseAction(view(strong, 0), level), { type: 'bid', bid: 9 })
    assert.deepEqual(chooseAction(view(caller, 0), level), { type: 'trump', suit: 'S' })
  }
})

test('a winning partner keeps the lead while we save the red joker', () => {
  const hand = ['6S', 'JR']
  const trick: Play[] = ['10S', 'AS', 'QS'].map((card, i) => ({ card, seat: i + 1, dead: false }))
  const left = [...hand, ...trick.map(p => p.card), 'KH', '7C', '7D']
  const seen = deck(defaults).filter(c => !left.includes(c))
  const game: Game = {
    ...createGame(defaults, 'support'), turn: 0, phase: 'play', trump: 'S',
    maker: 0, bid: 5, won: [4, 3], trick, hands: [hand, ['KH'], ['7C'], ['7D']],
    tricks: Array.from({ length: 7 }, () => seen.splice(0, 4).map((card, seat) => ({ card, seat, dead: false }))),
  }
  for (const level of ['normal', 'hard'] as const) {
    assert.deepEqual(chooseAction(view(game, 0), level), { type: 'play', card: '6S' })
  }
})

test('hard reads a void and lets partner win a side trick to secure the contract', () => {
  let game = createGame(defaults, 'late19')
  for (const bid of [5, 0, 0, 0]) game = act(game, game.turn, { type: 'bid', bid })
  game = act(game, game.turn, { type: 'trump', suit: 'S' })
  const line = [
    'AS KS QS 6S', '7S 7H JB 8S', '6C 8C JC KC', 'AC 10C 9C JR',
    '9S 9H 8D JS', 'QC 7C 10D 8H', 'AD KD JH 9D', '7D',
  ]
  for (const card of line.join(' ').split(' ')) game = act(game, game.turn, { type: 'play', card })
  // Seat 2 showed out on AD. The leader has one card left, so at least one
  // of the missing JD and QD must be with our partner at seat 3. We need both
  // remaining tricks. Keep the last trump instead of cutting partner's winner.
  assert.deepEqual(game.won, [4, 3])
  const move = chooseAction(view(game, 1), 'hard')
  assert.deepEqual(move, { type: 'play', card: '10H' })
  game = act(game, 1, move)
  while (!game.history.length) game = act(game, game.turn, chooseAction(view(game, game.turn), 'normal'))
  assert.deepEqual(game.won, [4, 5])
  assert.deepEqual(game.scores, [0, 5])
})

test('hidden hands, commitment and seed cannot influence bidding or play', () => {
  let game = createGame(defaults, 'real')
  for (let i = 0; i < 6; i++) {
    const seat = game.turn
    const alternate = { ...game, seed: 'other', commitment: 'other', hands: game.hands.slice() }
    const a = (seat + 1) % 4
    const b = (seat + 2) % 4
    alternate.hands[a] = game.hands[b]
    alternate.hands[b] = game.hands[a]
    const v = view(game, seat)
    const before = structuredClone(v)
    const move = chooseAction(v, 'hard')
    assert.deepEqual(move, chooseAction(view(alternate, seat), 'hard'))
    assert.deepEqual(v, before)
    game = act(game, seat, move)
  }
})

for (const settings of [
  { players: 4, old: false, jokerLead: 'bawan' },
  { players: 6, old: false, jokerLead: 'bawan' },
  { players: 4, old: true, jokerLead: 'bawan' },
] as const) {
  test(`every level plays legally to the decisive trick in Bo ${settings.players} ${settings.old ? 'old' : settings.jokerLead}`, () => {
    for (const difficulty of levels) {
      let game = createGame({ ...defaults, ...settings, difficulty }, 'legal-' + difficulty)
      while (!game.history.length) {
        const v = view(game, game.turn)
        const action = chooseAction(v, difficulty)
        assert.ok(v.legal.some(candidate => JSON.stringify(candidate) === JSON.stringify(action)))
        game = act(game, game.turn, action)
      }
      const total = settings.old ? 8 : 9
      const result = game.history[0]
      const threshold = result.made ? result.bid : total - result.bid + 1
      assert.equal(game.won[result.team], threshold)
      assert.equal(game.tricks.length, game.won[0] + game.won[1])
      assert.deepEqual(game.trick, [])
      assert.ok(game.hands.every(hand => hand.length === total - game.tricks.length))
    }
  })
}

function mockStorage(t: import('node:test').TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, payload: string) => { data.set(key, payload) },
      removeItem: (key: string) => { data.delete(key) },
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
}

test('a lesson cannot replace a saved match and a resumed player can dismiss tips permanently', async t => {
  mockStorage(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const profile = { name: 'مريم', avatar: 6 }
  let current!: Snapshot
  function receive(s: Snapshot) { current = s }
  const match = solo(defaults, profile, receive, 'new', true)
  await Promise.resolve()
  const before = current.view
  match.close()
  const lesson = solo({ ...defaults, players: 6 }, profile, receive, 'lesson', true)
  await Promise.resolve()
  assert.equal(current.view.options.players, 6)
  assert.notEqual(current.view.commitment, before.commitment)
  lesson.dismissTips!()
  lesson.close()
  const resumed = solo(defaults, profile, receive, 'resume')
  await Promise.resolve()
  assert.deepEqual(current.view, before)
  assert.equal(resumed.tips, true)
  resumed.dismissTips!()
  resumed.close()
  const quiet = solo(defaults, profile, receive, 'resume')
  await Promise.resolve()
  assert.deepEqual(current.view, before)
  assert.equal(quiet.tips, false)
  quiet.close()
  localStorage.removeItem('kout.solo.v6')
  assert.equal(hasSave(), false)
  const firstLesson = solo(defaults, profile, receive, 'lesson', true)
  await Promise.resolve()
  const guided = current.view
  firstLesson.close()
  const back = solo(defaults, profile, receive, 'resume')
  await Promise.resolve()
  assert.deepEqual(current.view, guided)
  assert.equal(back.tips, true)
  assert.equal(back.lesson, true)
  back.close()
})

test('solo timers, reactions, resume and cleanup share one durable deal', async t => {
  mockStorage(t)
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const states: Snapshot[] = []
  const current = () => states.at(-1)!
  const profile = { name: 'M', avatar: 2 }
  const options: Options = { ...defaults, players: 6, timer: 1, bawan: 'never' }
  const session = solo(options, profile, state => states.push(state), 'new', true)
  await Promise.resolve()
  assert.equal(hasSave(), true)
  if (current().hamam) t.mock.timers.tick(HAMAM_MS)
  assert.equal(current().view.hand.length, 9)
  session.react(3)
  assert.equal(current().reaction?.seat, 0)
  t.mock.timers.tick(2000)
  assert.ok(current().reaction!.seat > 0)
  for (let i = 0; i < 80 && current().view.phase !== 'round'; i++) t.mock.timers.tick(5000)
  assert.equal(current().view.phase, 'round')
  const snapshot = current().view
  const n = states.length
  t.mock.timers.tick(10_000)
  assert.equal(states.length, n)
  session.close()
  session.react(1)
  assert.equal(states.length, n)
  const resumed = solo(defaults, profile, state => states.push(state), 'resume')
  await Promise.resolve()
  assert.deepEqual(current().view, snapshot)
  assert.equal(resumed.tips, false)
  resumed.act({ type: 'next' })
  assert.equal(current().view.round, 2)
  resumed.close()
  const after = states.length
  t.mock.timers.tick(10_000)
  assert.equal(states.length, after)
  localStorage.setItem('kout.solo.v6', '{"badSave":true}')
  assert.equal(hasSave(), false)
})
