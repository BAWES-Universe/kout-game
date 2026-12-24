// Paired opening experiment. Compare the same seat taking Bab and passing.
// Later turns use the real policy, including Malzoom after all passes.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'

const { chooseAction } = await tsImport('../src/game/bots.ts', import.meta.url)
const { act, createGame, defaults, view } = await tsImport('../src/game/rules.ts', import.meta.url)

const count = Number(process.argv[2] ?? 600)
assert.ok(Number.isSafeInteger(count) && count > 0)
const prefix = 'sanad-pressure/'
const modes = {}
const play = (g) => chooseAction(view(g, g.turn), 'hard')
function finish(opening, bid) {
  const us = opening.turn % 2
  let g = act(opening, opening.turn, { type: 'bid', bid })
  while (!g.history.length) g = act(g, g.turn, play(g))
  const r = g.history[0]
  const ourCall = r.maker % 2 === us
  return {
    bid: r.bid,
    kept: r.maker === opening.turn,
    theirs: !ourCall,
    made: r.made,
    net: r.team === us ? r.points : -r.points,
  }
}
for (const mode of ['4', '6', 'old']) {
  const options = { ...defaults, players: mode === '6' ? 6 : 4, old: mode === 'old' }
  const groups = {}
  for (let i = 0; i < count; i++) {
    const opening = createGame(options, prefix + i)
    const choice = play(opening).bid
    if (choice > 5) continue
    const group = choice === 5 ? 'bab' : 'taf'
    const r = (groups[group] ??= {
      boards: 0,
      kept: 0,
      made: 0,
      partner: 0,
      theirSix: 0,
      brokenSix: 0,
      pushedFromFive: 0,
      brokenAfterPush: 0,
      higher: 0,
      brokenHigher: 0,
      babNet: 0,
      tafNet: 0,
      better: 0,
      worse: 0,
      equal: 0,
    })
    const bab = finish(opening, 5)
    const taf = finish(opening, 0)
    r.boards++
    r.babNet += bab.net
    r.tafNet += taf.net
    r[bab.net === taf.net ? 'equal' : bab.net > taf.net ? 'better' : 'worse']++
    if (bab.kept) {
      r.kept++
      if (bab.made) r.made++
    } else if (!bab.theirs) r.partner++
    else if (bab.bid === 6) {
      r.theirSix++
      if (!bab.made) r.brokenSix++
      if (taf.theirs && taf.bid === 5) {
        r.pushedFromFive++
        if (!bab.made) r.brokenAfterPush++
      }
    } else {
      r.higher++
      if (!bab.made) r.brokenHigher++
    }
  }
  modes[mode] = groups
}
const json = JSON.stringify({ prefix, count, modes }, null, 2) + '\n'
if (process.argv[3]) writeFileSync(process.argv[3], json)
else process.stdout.write(json)
