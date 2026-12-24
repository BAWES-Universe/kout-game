// node scripts/bot-openings.mjs > docs/evidence/ustad/openings.json
// Only the first caller after any automatic Hamam redraws. Old Kout has no jokers.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'

const baseline = 'c31a0420a6390837c257975767eaf728171e3ef4'
const path = 'artifacts/ustad/openings'
mkdirSync(path, { recursive: true })
for (const name of ['rules', 'bots']) {
  const source = execFileSync('git', ['show', baseline + ':src/game/' + name + '.ts'])
  writeFileSync(path + '/' + name + '.ts', source)
}
const { createGame, defaults, isJoker, suit, suits, view } = await tsImport(
  '../src/game/rules.ts',
  import.meta.url,
)
const { chooseAction: previous } = await tsImport('../artifacts/ustad/openings/bots.ts', import.meta.url)
const { chooseAction: current } = await tsImport('../src/game/bots.ts', import.meta.url)
const prefix = 'ustad-open-v1/'
const count = 10_000
const modes = {}
for (const players of [4, 6]) {
  const options = { ...defaults, players }
  const histogram = () => ({ 0: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 })
  const calls = { normal: histogram(), hard: histogram(), candidate: histogram() }
  const examples = []
  let eligible = 0
  for (let i = 0; i < count; i++) {
    const seed = prefix + i
    const game = createGame(options, seed)
    const v = view(game, game.turn)
    const { hand, seat } = v
    if (!hand.some(isJoker)) continue
    if (!suits.some((s) => hand.includes('A' + s) && hand.filter((c) => suit(c) === s).length >= 4)) continue
    eligible++
    const bids = {
      normal: previous(v, 'normal').bid,
      hard: previous(v, 'hard').bid,
      candidate: current(v, 'hard').bid,
    }
    for (const [policy, bid] of Object.entries(bids)) {
      assert.ok(v.legal.some((a) => a.type === 'bid' && a.bid === bid))
      calls[policy][bid]++
    }
    if (examples.length < 3) examples.push({ seed, seat, hand, bids })
  }
  modes[players] = { eligible, calls, examples }
}
const filter =
  'Opening seat only, at least one joker and four or more printed cards including the ace in one suit. First three eligible examples per mode. Zero means pass.'
console.log(JSON.stringify({ baseline, prefix, count, filter, modes }, null, 2))
