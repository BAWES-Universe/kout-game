import assert from 'node:assert/strict'
import * as currentRules from '../src/game/rules.ts'
import * as currentBots from '../src/game/bots.ts'

const scenarios = {
  bid: [34, 1],
  trump: [34, 4],
  follow: [34, 16],
  six: [987, 2],
  'six-play': [987, 41],
  old: [2, 0],
  pass: [26, 3],
  made: [7],
  five: [7],
  double: [31],
  missed: [1],
  big: [845],
  break: [1],
  comeback: [76],
  win: [13],
  loss: [1],
  bawan: [39],
  broken: [1],
  kout: [3388],
}

// Check the rendered scene against the outcome we selected, not just the
// presence of a generic result. The old Kout seed now plays to target,
// so use a fresh 51–0 deal for builds with trailing-team dealing.
export const moments = {
  made: 'made',
  missed: 'miss',
  five: 'made',
  double: 'miss',
  big: 'big',
  break: 'break',
  comeback: 'comeback',
  win: 'win',
  loss: 'loss',
  kout: 'kout',
  bawan: 'bawan',
}

// Pick interesting hands by reproducible seed, e.g. both jokers or a 51–0
// shutout. Save only options, seed and legal actions. The game reconstructs
// every deal itself. Record the deciding play separately from the save, as
// the player can have several legal cards left at that point.
export function practice(name, rules = currentRules, bots = currentBots) {
  const { act, view, createGame, defaults, verify } = rules
  const strict = defaults.jokerLead === 'bawan'
  // Archived galleries use the original rotation or an earlier bot policy.
  const archived = { bawan: [25], kout: [724] }
  const fixed = { ...archived, win: [4], kout: [strict ? 7544 : 2372] }
  const prior = !rules.nextDealer ? fixed : defaults.difficulty === 'normal' ? archived : {}
  const [n, cut] = prior[name] ?? scenarios[name]
  const seed = n.toString(16).padStart(64, '0')
  const options = {
    ...defaults,
    // The seeded gallery positions were played at Regular.
    difficulty: 'normal',
    timer: 0,
    old: name === 'old',
    forceDealer: name !== 'pass' && defaults.forceDealer,
    players: name.startsWith('six') ? 6 : 4,
    target: ['win', 'loss'].includes(name) ? 31 : 101,
  }
  let game = createGame(options, seed)
  const bab = name === 'five' || name === 'double'
  let log, card
  while (game.phase !== 'end') {
    if (bab && game.tricks.length === 5) break
    if (game.log.length === cut) {
      assert.equal(game.turn, 0)
      log = game.log
      break
    }
    if (game.phase === 'round' && ['made', 'missed', 'broken', 'big', 'break'].includes(name)) break
    let action = bots.chooseAction(view(game, game.turn), options.difficulty)
    if (game.turn === 0 && game.phase === 'play') {
      log = game.log
      card = action.card
    }
    if (game.phase === 'bid' && game.turn === 0) {
      if (bab) action = { type: 'bid', bid: 5 }
      if (['bawan', 'loss', 'broken'].includes(name)) action = { type: 'bid', bid: 9 }
      if (['made', 'missed'].includes(name)) action = { type: 'bid', bid: 6 }
      if (name === 'big' || name === 'break') action = { type: 'bid', bid: 8 }
    }
    game = act(game, game.turn, action)
  }
  if (bab) {
    const won = name === 'five'
    assert.equal(game.bid, 5)
    assert.equal(game.malzoom, false)
    assert.deepEqual(game.won, won ? [5, 0] : [0, 5])
    assert.equal(game.hands[0].length, 4)
    if (rules === currentRules) {
      assert.equal(game.phase, 'round')
      assert.deepEqual(game.scores, won ? [5, 0] : [0, 10])
    }
  } else if (game.phase === 'end') {
    assert(verify(view(game, 0)))
    assert.equal(game.winner, name === 'loss' ? 1 : 0)
    assert.equal(game.reason, ['bawan', 'kout'].includes(name) ? name : 'target')
    if (name === 'kout') assert.deepEqual(game.scores, [51, 0])
    const cameBack = game.history.slice(0, -1).some(({ scores }) => scores[1] - scores[0] >= 10)
    if (name === 'comeback') {
      assert(cameBack)
      assert.deepEqual(game.scores, game.dealerRule ? [104, 63] : strict ? [103, 91] : [104, 73])
    } else if (name === 'win') assert(!cameBack)
  } else if (game.phase === 'round') {
    assert.equal(game.history[0].made, name === 'made' || name === 'big')
    if (name === 'big' || name === 'break') {
      assert.equal(game.bid, 8)
      assert.deepEqual(game.scores, name === 'big' ? [8, 0] : [0, 16])
    }
  }
  assert(log)
  if (cut !== undefined) assert.equal(log.length, cut)
  if (name === 'pass') assert.equal(act(game, 0, { type: 'bid', bid: 0 }).phase, 'round')
  if (name === 'broken') {
    assert.deepEqual(game.won, [0, 1])
    assert.equal(game.bid, 9)
    assert.deepEqual(game.scores, [0, 18])
  }
  return { save: JSON.stringify({ options, seed, log, commitment: game.commitment }), card }
}
