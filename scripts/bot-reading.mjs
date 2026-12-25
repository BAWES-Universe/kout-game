// Generate the pinned baseline traces first with Node 22 and npm ci.
// node scripts/bot-bench.mjs --baseline-only --cache --jobs 3 --deals 400
// node scripts/bot-reading.mjs --deals 400 --out docs/evidence/ustad/reading.json
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { tsImport } from 'tsx/esm/api'

import { expert, ustad, prefixFor, traceFile } from './bot-baselines.mjs'

const { values } = parseArgs({
  options: { sanad: { type: 'boolean' }, deals: { type: 'string', default: '400' }, out: { type: 'string' } },
})
const count = Number(values.deals)
assert.ok(Number.isSafeInteger(count) && count > 0)
const baseline = values.sanad ? ustad : expert
const prefix = prefixFor(values.sanad)
const path = values.sanad ? 'artifacts/sanad/ustad' : 'artifacts/ustad/base'
const samples = 48
for (const name of values.sanad ? ['rules', 'bots', 'auction', 'forecast', 'inference'] : ['rules', 'bots']) {
  const source = execFileSync('git', ['show', baseline + ':src/game/' + name + '.ts'])
  assert.ok(source.equals(readFileSync(path + '/' + name + '.ts')), 'Regenerate pinned baseline traces')
}
const { act, createGame, defaults, view } = await tsImport('../' + path + '/rules.ts', import.meta.url)
const { sampleHands: previous } = await tsImport('../' + path + '/bots.ts', import.meta.url)
const { sampleHands: current } = await tsImport('../src/game/inference.ts', import.meta.url)

function predict(v) {
  // Include every outstanding ace/king of Hokom and joker hidden from
  // the second player to act. Never use the real deal to pick the cards.
  const seen = new Set(v.hand)
  for (const p of [...v.tricks.flat(), ...v.trick]) seen.add(p.card)
  const cards = ['A' + v.trump, 'K' + v.trump]
  if (!v.options.old) cards.push('JB', 'JR')
  const hidden = cards.filter((card) => !seen.has(card))
  if (!hidden.length) return
  const distributions = [previous(v, samples), current(v, samples)]
  const sizes = distributions.map((worlds) => worlds.length)
  if (sizes.includes(0)) return { predictions: [], sizes }
  const predictions = hidden.map((card) => {
    const estimates = distributions.map((worlds) => {
      const p = v.counts.map(() => 0)
      for (const hands of worlds) {
        const owner = hands.findIndex((hand) => hand.includes(card))
        assert.ok(owner >= 0 && owner !== v.seat)
        p[owner]++
      }
      return p.map((n) => n / worlds.length)
    })
    return { card, estimates }
  })
  return { predictions, sizes }
}

function metric() {
  return { cards: 0, seatPredictions: 0, previous: 0, current: 0 }
}

// Only the evaluator sees the true owner, after both readers have
// submitted estimates. No observations or labels go back to either one.
function score(predictions, seat, hands, metrics) {
  for (const { card, estimates } of predictions) {
    const owner = hands.findIndex((hand) => hand.includes(card))
    assert.ok(owner >= 0 && owner !== seat)
    const m = card.startsWith('J') ? metrics.jokers : metrics.hokomAceKing
    m.cards++
    for (let i = 0; i < hands.length; i++) {
      if (i === seat) continue
      const observed = Number(i === owner)
      m.seatPredictions++
      m.previous += (estimates[0][i] - observed) ** 2
      m.current += (estimates[1][i] - observed) ** 2
    }
  }
}

function evaluate(mode, level) {
  const options = { ...defaults, players: mode === '6' ? 6 : 4, old: mode === 'old', difficulty: level }
  const source = values.sanad ? 'ustad' : level
  const file = traceFile(mode, source, prefix)
  const lines = JSON.parse(readFileSync(file, 'utf8'))
  assert.ok(lines.length >= count, 'Regenerate baseline traces with at least ' + count + ' deals')
  const metrics = { hokomAceKing: metric() }
  if (!options.old) metrics.jokers = metric()
  let eligible = 0,
    paired = 0,
    previousEmpty = 0,
    currentEmpty = 0
  for (let i = 0; i < count; i++) {
    let game = createGame(options, prefix + i)
    for (const [action] of lines[i]) {
      if (game.phase === 'play' && game.trick.length === 1 && game.tricks.length % 2 === 0) {
        const v = view(game, game.turn)
        delete v.commitment
        delete v.reveal
        const result = predict(v)
        if (result) {
          eligible++
          const [a, b] = result.sizes
          if (!a) previousEmpty++
          if (!b) currentEmpty++
          if (a && b) {
            paired++
            score(result.predictions, v.seat, game.hands, metrics)
          }
        }
      }
      game = act(game, game.turn, action)
    }
    assert.equal(game.history.length, 1)
  }
  for (const m of Object.values(metrics)) {
    if (!m.seatPredictions) continue
    m.errorReductionPct = m.previous ? Number((100 * (1 - m.current / m.previous)).toFixed(2)) : null
    m.previous = Number((m.previous / m.seatPredictions).toFixed(6))
    m.current = Number((m.current / m.seatPredictions).toFixed(6))
  }
  return { eligible, paired, previousEmpty, currentEmpty, ...metrics }
}

const report = {
  baseline,
  prefix,
  dealsPerModeAndLevel: count,
  requestedSamplesPerReader: samples,
  positions:
    'Baseline self-play, second player to act on hands 1, 3, 5, 7 and 9 if reached. Eligible positions have at least one unseen target. Paired positions have samples from both readers.',
  metric:
    'Mean squared error per unseen card and other seat, also known as the binary Brier score. Predicted ownership is the fraction of sampled worlds assigning that card to the seat. The observed value is 1 for the actual owner and 0 elsewhere. Lower is better.',
  interpretation:
    'Error reduction is relative to the previous sampler on exactly the same observations. The level labels describe the baseline players producing the traces. Repeated observations of a card or a deal are correlated.',
  modes: {},
}
for (const mode of ['4', '6', 'old']) {
  report.modes[mode] = values.sanad
    ? { ustad: evaluate(mode, 'hard') }
    : { normal: evaluate(mode, 'normal'), hard: evaluate(mode, 'hard') }
}
const json = JSON.stringify(report, null, 2) + '\n'
if (values.out) writeFileSync(values.out, json)
else process.stdout.write(json)
