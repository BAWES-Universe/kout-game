import { act, createGame, defaults } from '../src/game/rules'

// Real deals, stopped at seat zero after four completed hands. In both,
// partner leads the Hokom ace and the opponent follows with the eight.
export function partnerAce(players: 4 | 6) {
  const four = players === 4
  const seed = four ? 'clubs-181743' : 'clubs-1901'
  const cards = four
    ? 'KD 9D 10S JD 9S JB JS KS 7D QD AH KH AD 9H 8H 10D AS 8S'
    : '5H 2H 7H 2C 4H KH 6H 3H KS 2S 2D JR JC AH 5C 3C 6C 10C 9D 9H QD JD 10D 5D AS 8S'
  let game = createGame({ ...defaults, players, timer: 0 }, seed)
  while (game.phase === 'bid') {
    game = act(game, game.turn, { type: 'bid', bid: game.turn === players - 2 ? 5 : 0 })
  }
  game = act(game, game.turn, { type: 'trump', suit: 'S' })
  for (const card of cards.split(' ')) game = act(game, game.turn, { type: 'play', card })
  return game
}
