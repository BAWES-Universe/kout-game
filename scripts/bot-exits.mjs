// Offline audit only. Record the cheaper alternative from the public view
// before revealing either outcome, then continue both lines with Sanad.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'
import { prefixFor } from './bot-baselines.mjs'

const { act, createGame, defaults, view, handTarget, lead, isJoker, playOf, rank, suit, winner } =
  await tsImport('../src/game/rules.ts', import.meta.url)
const { chooseAction } = await tsImport('../src/game/bots.ts', import.meta.url)
const prefix = prefixFor(true)
const modes = {}
const decide = (v) => chooseAction(v, 'hard')

function alternative(v, played) {
  if (!isJoker(played) || !lead(v.trick, v.trump)) return
  const cost = (c) => rank(c) + (suit(c) === v.trump ? 20 : 0)
  return v.legal
    .map((a) => a.card)
    .filter((c) => !isJoker(c) && !(played === 'JB' && c === 'A' + v.trump))
    .filter((c) => winner([...v.trick, playOf(v, c)], v.trump) === v.seat)
    .sort((a, b) => cost(a) - cost(b))[0]
}
function result(g, side, index) {
  return {
    win: g.history[0].team === side,
    dead: g.tricks.slice(index).some((t) => t[0].dead && t[0].seat % 2 === side),
  }
}
for (const players of [4, 6]) {
  const start = players === 4 ? 600 : 1200
  const records = []
  for (let i = start; i < 2 * start; i++) {
    let g = createGame({ ...defaults, players }, prefix + i)
    const choices = []
    while (!g.history.length) {
      const v = view(g, g.turn),
        action = decide(v)
      const cheaper = action.type === 'play' && alternative(v, action.card)
      if (cheaper) choices.push({ position: g, cheaper, played: action.card })
      g = act(g, g.turn, action)
    }
    for (const { position, cheaper, played } of choices) {
      const seat = position.turn,
        side = seat % 2
      let other = act(position, seat, { type: 'play', card: cheaper })
      while (!other.history.length) other = act(other, other.turn, decide(view(other, other.turn)))
      const actual = result(g, side, position.tricks.length)
      const alternate = result(other, side, position.tricks.length)
      const need = handTarget(position, side) - position.won[side]
      assert.ok(need > 0)
      records.push({ i, step: position.log.length, seat, need, played, cheaper, actual, alternate })
    }
  }
  const kept = records.filter((r) => r.actual.win && !r.alternate.win).length
  const lost = records.filter((r) => !r.actual.win && r.alternate.win).length
  modes[players] = { kept, lost, same: records.length - kept - lost, records }
  console.error(players, kept, lost, records.length)
}
const json = JSON.stringify({ prefix, modes }, null, 2) + '\n'
if (process.argv[2]) writeFileSync(process.argv[2], json)
else process.stdout.write(json)
