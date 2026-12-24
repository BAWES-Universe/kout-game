// From the repo root after running bot-bench.mjs --sanad. Unlike the deal
// benchmark, a seat swap can change the dealer on every later board.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'
import { ustad } from './bot-baselines.mjs'

for (const name of ['rules', 'bots', 'auction', 'forecast', 'inference']) {
  const source = execFileSync('git', ['show', ustad + ':src/game/' + name + '.ts'])
  assert.ok(source.equals(readFileSync('artifacts/sanad/ustad/' + name + '.ts')))
}
const { chooseAction: previous } = await tsImport('../artifacts/sanad/ustad/bots.ts', import.meta.url)
const { chooseAction: current } = await tsImport('../src/game/bots.ts', import.meta.url)
const { createGame, defaults, view, act, replay } = await tsImport('../src/game/rules.ts', import.meta.url)
const pairs = Number(process.argv[2] ?? 24)
assert.ok(Number.isSafeInteger(pairs) && pairs > 0)
const prefix = 'sanad-match/'
const modes = {}
function play(opening, side) {
  let g = opening
  while (g.phase !== 'end') {
    const choose = g.turn % 2 === side ? current : previous
    g = act(g, g.turn, choose(view(g, g.turn), 'hard'))
  }
  assert.deepEqual(replay(g.options, g.seed, g.log, g.commitment), g)
  return [g.winner === side, g.scores[side], g.scores[1 - side], g.round, g.reason]
}
for (const mode of ['4', '6', 'old']) {
  const options = { ...defaults, players: mode === '6' ? 6 : 4, old: mode === 'old' }
  const records = []
  for (let i = 0; i < pairs; i++) {
    const opening = createGame(options, prefix + i)
    records.push([play(opening, 0), play(opening, 1)])
  }
  const results = records.flat()
  const wins = results.filter(([won]) => won).length
  const deals = results.reduce((sum, row) => sum + row[3], 0)
  const swept = records.filter(([even, odd]) => even[0] && odd[0]).length
  const split = records.filter(([even, odd]) => even[0] !== odd[0]).length
  modes[mode] = { wins, deals, swept, split, lostBoth: pairs - swept - split, records }
  console.error(mode, wins, 'of', 2 * pairs, 'matches across', deals, 'deals')
}
const fields = ['Sanad won', 'Sanad points', 'Ustad points', 'deals', 'finish']
const json = JSON.stringify({ ustad, prefix, pairs, target: defaults.target, fields, modes }, null, 2) + '\n'
if (process.argv[3]) writeFileSync(process.argv[3], json)
else process.stdout.write(json)
