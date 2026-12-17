import assert from 'node:assert/strict'
import { act, view, createGame, defaults, verify } from '../src/game/rules.ts'
import { chooseAction } from '../src/game/bots.ts'

const scenarios = {
  bid: [34, 1],
  trump: [34, 4],
  follow: [34, 16],
  six: [987, 2],
  'six-play': [987, 41],
  old: [2, 0],
  made: [7],
  missed: [1],
  win: [4],
  loss: [1],
  bawan: [25],
  kout: [2372],
}

// Pick interesting hands by reproducible seed, e.g. both jokers or a 51–0
// shutout. Save only options, seed and legal actions. The game reconstructs
// every deal itself. Results are captured after actually playing the last
// card in the browser and waiting for the remaining players to finish.
export function practice(name) {
  const [n, cut] = scenarios[name]
  const seed = n.toString(16).padStart(64, '0')
  const options = {
    ...defaults,
    timer: 0,
    old: name === 'old',
    players: name.startsWith('six') ? 6 : 4,
    target: ['win', 'loss'].includes(name) ? 31 : 101,
  }
  let game = createGame(options, seed)
  let log
  while (game.phase !== 'end') {
    if (game.log.length === cut) {
      assert.equal(game.turn, 0)
      log = game.log
      break
    }
    if (game.phase === 'round' && ['made', 'missed'].includes(name)) break
    if (game.turn === 0 && game.phase === 'play' && game.hands[0].length === 1) log = game.log
    let action = chooseAction(view(game, game.turn), options.difficulty)
    if (game.phase === 'bid' && game.turn === 0) {
      if (['bawan', 'loss'].includes(name)) action = { type: 'bid', bid: 9 }
      if (['made', 'missed'].includes(name)) action = { type: 'bid', bid: 6 }
    }
    game = act(game, game.turn, action)
  }
  if (game.phase === 'end') {
    assert(verify(view(game, 0)))
    assert.equal(game.winner, name === 'loss' ? 1 : 0)
    assert.equal(game.reason, ['bawan', 'kout'].includes(name) ? name : 'target')
    if (name === 'kout') assert.deepEqual(game.scores, [51, 0])
  } else if (game.phase === 'round') assert.equal(game.history[0].made, name === 'made')
  assert(log)
  return JSON.stringify({ options, seed, log })
}
