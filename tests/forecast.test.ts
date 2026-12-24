import assert from 'node:assert/strict'
import test from 'node:test'
import { forecast } from '../src/game/forecast'
import { deck, defaults, playOf, winner, type PlayContext } from '../src/game/rules'

// Compare the last hand against the rules engine, including a Hokom
// ace still out against black and both sides of the original auction.
for (const players of [4, 6] as const) {
  test('Bo ' + players + ' · forecasts current and historical joker leads exactly as played', () => {
    for (const jokerLead of ['standard', 'bid', 'all', 'ace', 'bawan'] as const) {
      const options = { ...defaults, players, jokerLead }
      for (const maker of [0, 1, 2])
        for (const bid of [5, 8, 9])
          for (const card of ['JR', 'JB']) {
            for (const last of ['7H', '7S', 'JS', 'AS']) {
              const remaining = [card, 'AH', '8H', '9H', '10H', 'JH'].slice(0, players)
              remaining[players - 1] = last
              const rest = deck(options).filter((c) => !remaining.includes(c))
              const tricks = Array.from({ length: 8 }, () =>
                rest.splice(0, players).map((card, seat) => ({ card, seat, dead: false })),
              )
              const v: PlayContext = {
                bid,
                maker,
                seat: 0,
                trump: 'S',
                hand: [card],
                options,
                trick: [],
                tricks,
              }
              const evaluate = forecast(v, 'S', maker)
              const world = remaining.map((c) => [c])
              const trick = [playOf(v, card)]
              for (let seat = 1; seat < players; seat++) {
                trick.push(playOf({ ...v, seat, trick, hand: world[seat] }, remaining[seat]))
              }
              const expected = Number(winner(trick, 'S') % 2 === 0)
              assert.equal(evaluate(world, bid, card), expected)
              assert.equal(evaluate(world, bid), expected)
              assert.equal(v.tricks.length, 8)
              assert.equal(v.trick.length, 0)
            }
          }
    }
  })
}

test('resumed standard · winning the ace promotes a live red opening on the next hand', () => {
  const options = { ...defaults, jokerLead: 'standard' as const }
  const world = [
    ['AS', 'JR'],
    ['8S', 'AH'],
    ['7S', '7H'],
    ['6S', '8H'],
  ]
  const rest = deck(options).filter((c) => !world.flat().includes(c))
  const tricks = Array.from({ length: 7 }, () =>
    rest.splice(0, 4).map((card, seat) => ({ card, seat, dead: false })),
  )
  const v = { options, seat: 0, trick: [], tricks }
  const evaluate = forecast(v, 'S', 0)
  assert.equal(evaluate(world, 5, 'AS'), 2)
  assert.equal(evaluate(world, 5, 'AS'), 2)
  assert.equal(forecast({ ...v, options: defaults }, 'S', 0)(world, 5, 'AS'), 1)
  assert.deepEqual(world[0], ['AS', 'JR'])
})
