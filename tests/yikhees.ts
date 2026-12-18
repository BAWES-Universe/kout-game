import { act, createGame, defaults, isJoker, view, type Game } from '../src/game/rules'

// Play only public, legal actions. Keep jokers until the last possible reply.
export function deal(players: 4 | 6, id: number, bid: number, plays = 0) {
  let g = createGame({ ...defaults, players, timer: 0 }, 'yk-' + id)
  while (g.phase === 'bid') g = act(g, g.turn, { type: 'bid', bid: g.bid ? 0 : bid })
  g = act(g, g.turn, { type: 'trump', suit: 'S' })
  for (let i = 0; i < plays; i++) {
    const legal = view(g, g.turn).legal
    g = act(g, g.turn, legal.find((a) => a.type === 'play' && !isJoker(a.card)) ?? legal[0])
  }
  return g
}

// Seat zero holds both jokers on eight, or leads one into the other at 4–4.
export function opening(players: 4 | 6, bid: 5 | 8 | 9) {
  if (bid === 5) return deal(players, players === 4 ? 291 : 495, bid, players * 8)
  return deal(players, players === 4 ? 18 : 198, bid)
}

export function save({ seed, options, log, commitment }: Game) {
  return JSON.stringify({ seed, options, log, commitment })
}
