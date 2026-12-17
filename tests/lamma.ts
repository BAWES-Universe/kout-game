import { act, createGame, defaults, type Options, type Suit } from '../src/game/rules'

// Reproducible legal deals. The saved position stops immediately before a
// real bot's turn. No hands are assigned and no bot decisions are mocked.
export const positions = {
  partner: { seed: 1080, bids: [0, 0, 0, 5], trump: 'H', plays: '7D 9D 8D AD 6S JB AS', low: '8S' },
  partnerSix: {
    seed: 63,
    bids: [5, 0, 0, 0, 0, 0],
    trump: 'C',
    plays: 'AC KC 9C 7C QC 2C 5C JB 3C',
    low: 'JC',
  },
  ace: { seed: 163, bids: [6, 0, 0, 0], trump: 'D', plays: 'JD 7D 10D 7C 8C JC JR', low: '6C' },
  aceSix: { seed: 74, bids: [5, 0, 0, 0, 0, 0], trump: 'H', plays: '3D KD 7D 10D JR', low: '2D' },
  hokomAce: { seed: 1222, bids: [5, 0, 0, 0], trump: 'C', plays: 'KH JB 7H JH JC KC JR', low: '9C' },
} as const

interface Deal {
  seed: number
  bids: readonly number[]
  trump: Suit
  plays: string
}

export function position({ seed, bids, trump, plays }: Deal, difficulty: Options['difficulty'] = 'normal') {
  const players = bids.length === 6 ? 6 : 4
  let game = createGame({ ...defaults, players, timer: 0, difficulty }, 'lamma-' + seed)
  for (const bid of bids) game = act(game, game.turn, { type: 'bid', bid })
  game = act(game, game.turn, { type: 'trump', suit: trump })
  for (const card of plays.split(' ')) game = act(game, game.turn, { type: 'play', card })
  return game
}
