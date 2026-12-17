// npx tsx tests/bot-benchmark.ts [seed count]
// Play both sides of every shuffle. A deal win goes to the side that scores.
// Report raw points as well since setting a bid usually pays double.
import { chooseAction } from '../src/game/bots'
import { act, createGame, defaults, view, type Options } from '../src/game/rules'

const count = Number(process.argv[2] ?? 100)
if (!Number.isSafeInteger(count) || count <= 0) throw Error('Expected a positive integer seed count')

function match(players: 4 | 6, first: Options['difficulty'], second: Options['difficulty']) {
  const wins = [0, 0]
  const points = [0, 0]
  const tricks = [0, 0]
  const turns: number[] = []
  for (let i = 0; i < count; i++) {
    for (const side of [0, 1]) {
      let game = createGame({ ...defaults, players }, 'diwaniya-' + i)
      while (!game.history.length) {
        const ours = game.turn % 2 === side
        const start = performance.now()
        const move = chooseAction(view(game, game.turn), ours ? first : second)
        if (ours) turns.push(performance.now() - start)
        game = act(game, game.turn, move)
      }
      const result = game.history[0]
      const winner = result.team === side ? 0 : 1
      wins[winner]++
      points[winner] += result.points
      tricks[0] += result.won[side]
      tricks[1] += result.won[1 - side]
    }
  }
  turns.sort((a, b) => a - b)
  return {
    players,
    matchup: first + ' vs ' + second,
    wins: wins.join('–'),
    points: points.join('–'),
    tricks: tricks.join('–'),
    p95MsFirstTeam: turns[Math.floor(turns.length * .95)].toFixed(2),
  }
}

console.table(([4, 6] as const).flatMap(players => [
  match(players, 'normal', 'easy'),
  match(players, 'hard', 'normal'),
]))
