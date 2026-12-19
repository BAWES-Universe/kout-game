import { act, createGame, defaults, view, type Game, type Options } from '../src/game/rules'

// Recorded seeds exercise the real draw, cut, auction and scoring paths.
export const modes = [
  {
    players: 4,
    old: false,
    run: 'talab-144',
    hold: 'talab-9',
    flip: 'talab-3',
    pass: 'talab-9',
    retry: 'talab-71',
  },
  {
    players: 6,
    old: false,
    run: 'talab-22',
    hold: 'talab-14',
    flip: 'talab-12',
    pass: 'talab-8',
    retry: 'talab-1',
  },
  {
    players: 4,
    old: true,
    run: 'talab-0',
    hold: 'talab-0',
    flip: 'talab-2',
    pass: 'talab-0',
    retry: 'talab-75',
  },
] as const

export function opening({ players, old }: Pick<Options, 'players' | 'old'>, seed: string) {
  return createGame({ ...defaults, players, old, timer: 0, forceDealer: false, bawan: 'never' }, seed)
}

export function settle(game: Game, caller = -1) {
  while (game.phase === 'bid') {
    const bid = game.turn === caller ? (game.options.old ? 8 : 9) : 0
    game = act(game, game.turn, { type: 'bid', bid })
  }
  if (game.phase === 'trump') game = act(game, game.turn, { type: 'trump', suit: 'S' })
  while (game.phase === 'play') game = act(game, game.turn, view(game, game.turn).legal[0])
  return game
}
