import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/bots'
import { forecast } from '../src/game/forecast'
import { sampleHands } from '../src/game/inference'
import {
  act,
  createGame,
  defaults,
  handTarget,
  playOf,
  replay,
  view,
  winner,
  type Game,
} from '../src/game/rules'
import { position, scenes } from './sanad'

function decide(g: Game) {
  const v = view(g, g.turn)
  const before = structuredClone(v)
  const action = chooseAction(
    new Proxy(v, {
      get(target, key, receiver) {
        assert.ok(!['seed', 'hands', 'reveal', 'log', 'commitment', 'hamam'].includes(String(key)))
        return Reflect.get(target, key, receiver)
      },
    }),
    g.options.difficulty,
  )
  assert.deepEqual(v, before)
  assert.deepEqual(action, chooseAction(before, g.options.difficulty))
  return action
}

function finish(g: Game, card: string) {
  let next = act(g, g.turn, { type: 'play', card })
  while (!next.history.length) next = act(next, next.turn, decide(next))
  assert.deepEqual(replay(next.options, next.seed, next.log, next.commitment), next)
  return next
}

for (const [name, scene] of Object.entries(scenes)) {
  test('Sanad · ' + name + ' · the real bot plays the recorded card from a public view', () => {
    const g = scene.game()
    assert.notEqual(g.turn, 0)
    assert.deepEqual(decide(g), { type: 'play', card: scene.after })
    const after = finish(g, scene.after)
    assert.equal(after.history[0].team, g.turn % 2)
    assert.equal(winner(after.tricks[g.tricks.length], g.trump!), g.turn)
    if (name === 'king' || name === 'old') {
      assert.ok(g.tricks.flat().some((p) => p.card === 'A' + scene.after[1]))
      assert.ok(g.hands[g.turn].includes(scene.before))
    }
  })
}

test('Bo 6 · the club ace takes this one, saving black for the next club lead', () => {
  const g = scenes.save.game()
  const v = view(g, g.turn)
  assert.deepEqual(
    v.trick.map((p) => p.card),
    ['9C', '6C', '4C'],
  )
  for (const card of ['AC', 'JB']) {
    assert.equal(winner([...v.trick, playOf(v, card)], v.trump!), g.turn)
  }
  const after = finish(g, 'AC')
  const later = after.tricks[g.tricks.length + 2]
  assert.equal(later.find((p) => p.seat === g.turn)?.card, 'JB')
  assert.equal(winner(later, g.trump!), g.turn)
})

for (const [mode, setup, cheap, cash] of [
  ['Easy Bo 4', scenes.lesson.game, 'QC', 'JR'],
  [
    'Easy Bo 6',
    () =>
      position(
        6,
        160,
        '6 0 0 0 0 0 H KH 4H 5H 2C 2H 6H 8H 9H 3D 2S 10H 7H JS 10S 6C 3S 4S KS AD 9D 2D AC QD 5D 10D 3H 7D 8C JB JD KD 5S 4D QH 3C 10C 9S AS',
        'easy',
      ),
    'JH',
    'JR',
  ],
  [
    'Expert Bo 4',
    () => position(4, 216, '0 7 0 0 H AH QH 9H 8H 7H KH 6S 10H KD AD 7D 7S AS 9S KS 7C 8S 10S'),
    'JH',
    'JB',
  ],
] as const) {
  test(mode + ' · see the dead opening coming and keep a live exit', () => {
    const g = setup()
    const team = g.turn % 2
    assert.deepEqual(decide(g), { type: 'play', card: cash })
    const missed = finish(g, cheap)
    assert.ok(missed.tricks.at(-1)![0].dead)
    assert.notEqual(missed.history[0].team, team)
    const made = finish(g, cash)
    assert.equal(made.history[0].team, team)
    assert.ok(made.tricks.every((t) => !t[0].dead))
  })
}

for (const [mode, setup, card, joker] of [
  [
    'Bo 4 maker',
    () =>
      position(
        4,
        297,
        '5 0 0 0 S AS JR 6S QS 7H AH 9H 8H 9D 7D KD 8D 9S 10S JS 6C KC 7C 8C AC 10D QD JD AD KH 8S JH 10H 9C QC JC',
      ),
    '7S',
    'JB',
  ],
  [
    'Bo 4 defence',
    () =>
      position(
        4,
        73,
        '5 0 0 0 D AS 7D 6S 9S AH 7H 8H JB QS QD 7S JS AC QC 9C 6C 9H QH KH 10H KS 9D 7C 8S KC 8C 10S',
      ),
    '8D',
    'JR',
  ],
  [
    'Bo 6 maker',
    () =>
      position(
        6,
        61,
        '5 0 0 0 0 0 S 4C JC 6C 3C QC AC 5H 8H AH 4S 3H 4H AD 8D 4D 2D 9D JB JD 3D 6H QD 7D KD AS 10S 5S 2S 6S 3S 7S JS KS 7H 8S 5C 6D QH 2C 8C 9H 10D 5D 9S KH 10C 9C',
      ),
    'QS',
    'JR',
  ],
  [
    'Bo 6 maker with black',
    () =>
      position(
        6,
        52,
        '0 0 5 0 0 0 C JC QC KC 3C 5C 2D 2C 4C 7C 4D AC 8C AD 6D 7D 10D 3D 5D 10S AS 6S 4S JR 5S JH 5H 10H AH 2H 7H 4H QH 7S 3H 8H',
      ),
    'KH',
    'JB',
  ],
] as const) {
  test(mode + ' · clinching with an unused joker ends the deal at full score', () => {
    const g = setup()
    const team = g.turn % 2
    const v = view(g, g.turn)
    assert.equal(handTarget(v, team) - v.won[team], 1)
    assert.equal(v.trick.length, v.options.players - 1)
    assert.ok(v.legal.some((a) => a.type === 'play' && a.card === joker))
    for (const level of ['easy', 'normal', 'hard'] as const)
      assert.deepEqual(chooseAction(v, level), { type: 'play', card })
    const done = act(g, g.turn, { type: 'play', card })
    assert.equal(done.phase, 'round')
    assert.equal(done.history[0].team, team)
    assert.equal(done.scores[team], team === g.maker % 2 ? 5 : 10)
    assert.ok(done.hands[g.turn].includes(joker))
    assert.equal(done.tricks.length, g.tricks.length + 1)
    assert.deepEqual(replay(done.options, done.seed, done.log, done.commitment), done)
  })
}

test('A forecast stops at settlement. Only a real subsequent dead opening costs anything', () => {
  const v = view(createGame(defaults, 'settled'), 0)
  const evaluate = forecast(v, 'S', 0)
  const world = [
    ['AS', 'JR'],
    ['8S', 'AH'],
    ['7S', '7H'],
    ['6S', '8H'],
  ]
  const exposure = { dead: false }
  assert.equal(evaluate(world, 5, 'AS', 2, exposure), 1)
  assert.ok(exposure.dead)
  assert.equal(evaluate(world, 5, 'AS', 1, exposure), 1)
  assert.equal(exposure.dead, false)
  assert.equal(evaluate(world, 9, 'AS', 2, exposure), 2)
  assert.equal(exposure.dead, false)
})

test('Following high under an ace discounts smaller spots without inventing a void', () => {
  // Both are real legal continuations of the same deal. The observer
  // sees J or 6, and can update their belief about the outstanding 9.
  function likelihood(card: string) {
    const g = position(4, 157, '5 0 0 0 D AC ' + card)
    const v = view(g, g.turn)
    assert.equal(v.seat, 3)
    assert.ok(!v.hand.includes('9C'))
    const worlds = sampleHands(v, 512)
    assert.equal(worlds.length, 512)
    return worlds.filter((world) => world[2].includes('9C')).length
  }
  const high = likelihood('JC')
  assert.ok(high > 0 && high < likelihood('6C'))
})

for (const [id, expected] of [
  [12, 6],
  [5, 6],
  [160, 7],
  [125, 8],
] as const) {
  test('Bo 6 · distinguish a thin six from seven and eight · ' + id, () => {
    const g = createGame({ ...defaults, players: 6 }, 'sanad-dev/' + id)
    assert.deepEqual(decide(g), { type: 'bid', bid: expected })
  })
}

for (const [mode, id, withBab, withTaf] of [
  [4, 0, 5, -5],
  [6, 530, 12, 10],
  ['old', 2, 6, -5],
] as const) {
  test('Bab pressure · ' + mode + ' · identical cards, only the first call changes', () => {
    const players = mode === 6 ? 6 : 4
    const opening = createGame({ ...defaults, players, old: mode === 'old' }, 'sanad-pressure/' + id)
    assert.deepEqual(decide(opening), { type: 'bid', bid: 5 })
    const us = opening.turn % 2
    for (const bid of [5, 0]) {
      let g = act(opening, opening.turn, { type: 'bid', bid })
      if (bid) {
        // The opponent can pass but cannot also call five.
        assert.deepEqual(view(g, g.turn).legal.slice(0, 2), [
          { type: 'bid', bid: 0 },
          { type: 'bid', bid: 6 },
        ])
      }
      while (!g.history.length) g = act(g, g.turn, chooseAction(view(g, g.turn), 'hard'))
      const r = g.history[0]
      if (bid && mode === 4) {
        assert.equal(r.maker, opening.turn)
        assert.ok(r.made)
      } else {
        assert.notEqual(r.maker % 2, us)
        assert.equal(r.bid, bid ? 6 : 5)
      }
      assert.equal(r.team === us ? r.points : -r.points, bid ? withBab : withTaf)
      assert.deepEqual(replay(g.options, g.seed, g.log, g.commitment), g)
    }
  })
}
