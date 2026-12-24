import { act, createGame, defaults, view, type Options } from '../src/game/rules'

// Authentic deal prefixes shared by the regression tests and both video
// builds. Every action is replayed through the engine before asking the bot.
export function position(
  mode: 4 | 6 | 'old',
  id: number,
  moves: string,
  difficulty: Options['difficulty'] = 'hard',
) {
  const players = mode === 6 ? 6 : 4
  const options = { ...defaults, timer: 0, difficulty, players, old: mode === 'old' } as const
  let g = createGame(options, 'sanad-dev/' + id)
  for (const move of moves.split(' ')) {
    const action = view(g, g.turn).legal.find((a) =>
      a.type === 'bid'
        ? String(a.bid) === move
        : a.type === 'play'
          ? a.card === move
          : a.type === 'trump' && a.suit === move,
    )
    if (!action) throw new Error('Illegal move in saved position ' + move)
    g = act(g, g.turn, action)
  }
  return g
}

export const scenes = {
  king: {
    game: () => position(4, 13, '5 7 0 0 D AH 9H 10H JR 7S 10D 8S 6S AD 7D 8D 6C KD QD 9D 7H'),
    before: 'AC',
    after: 'KH',
  },
  save: {
    game: () =>
      position(6, 62, '5 0 0 0 6 0 H KH 8H 2D 7H 5H 2H 3H 9H 5S 10H JH 2C 3D 5D AD 4D 6D JR 9C 6C 4C'),
    before: 'JB',
    after: 'AC',
  },
  old: {
    game: () => position('old', 46, '0 5 0 0 D QH 10H 8H AH 10S 8S 7S AS 8D 7D KD 9D'),
    before: 'AD',
    after: 'KS',
  },
  lesson: {
    game: () =>
      position(
        4,
        119,
        '0 0 5 6 C AC 7C 8C 6C JS 8S 6S KS AS 9C 9S 10S AH 9H 8H JB 7S KC 7D QS 7H 10H JH KH 10C',
        'easy',
      ),
    before: 'QC',
    after: 'JR',
  },
} as const
