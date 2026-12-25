// From the repository root with Node 22 and npm ci. Fetch the baseline
// commit first in shallow clones. Each board starts at 0–0 under room rules.
// node scripts/bot-bench.mjs --deals 400 --jobs 3 --out artifacts/ustad/bench.json
// --sanad adds Ustad, paired Easy diagnostics and an independent board series.
// --cache saves/replays only pinned baseline self-play. Omit for a fresh run.
// --start 10000 --deals 12 --skip-expert is a separate, short development sample.
// --baseline-only, --self-only and --mode 4|6|old can narrow a run further.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { tsImport } from 'tsx/esm/api'

import { expert as baseline, ustad, prefixFor, traceFile } from './bot-baselines.mjs'

const allModes = ['4', '6', 'old']
const { values: flags } = parseArgs({
  options: {
    deals: { type: 'string', default: '32' },
    jobs: { type: 'string', default: '3' },
    start: { type: 'string', default: '0' },
    mode: { type: 'string' },
    out: { type: 'string' },
    'skip-expert': { type: 'boolean' },
    'self-only': { type: 'boolean' },
    'baseline-only': { type: 'boolean' },
    sanad: { type: 'boolean' },
    cache: { type: 'boolean' },
  },
})
const prefix = prefixFor(flags.sanad)
const modes = flags.mode ? [flags.mode] : allModes
const start = Number(flags.start),
  count = Number(flags.deals),
  jobs = Number(flags.jobs)
const opponents = flags['skip-expert'] ? ['normal'] : ['normal', 'hard']
if (flags.sanad) opponents.push('ustad')
const baselines = flags.sanad ? [...opponents, 'ustadEasy'] : opponents
const labels = flags['baseline-only'] ? baselines : [...baselines, 'candidate']
if (flags.sanad && !flags['baseline-only']) labels.push('easy')
assert.ok(modes.every((mode) => allModes.includes(mode)))
assert.ok(Number.isSafeInteger(start) && start >= 0 && Number.isSafeInteger(count) && count >= 2)
assert.ok(Number.isInteger(jobs) && jobs >= 1 && jobs <= 3)

const { act, createGame, defaults, deck, handTarget, isJoker, lead, playOf, rank, suit, view, winner } =
  await tsImport('../src/game/rules.ts', import.meta.url)

function jokerStats() {
  return {
    played: 0,
    deadOpener: 0,
    wonUnused: 0,
    plainWinner: 0,
    cheaperNow: 0,
    cheaperRunOut: 0,
    dead: 0,
    led: 0,
    noPlainReply: 0,
    opportunities: 0,
    optionalReplies: 0,
    overPartner: 0,
    losing: 0,
    cheaperLast: 0,
    overSecurePartner: 0,
    flagged: 0,
  }
}

// No hindsight. Only classify a costly reply from the acting seat's information.
// The broad counters are diagnostics. Protecting a vulnerable partner can be
// correct, and cashing a joker late may prevent a dead lead.
function observeJoker(v, card, j) {
  const played = isJoker(card)
  if (played) j.played++
  if (!lead(v.trick, v.trump)) {
    if (played && !v.trick.length && playOf(v, card).dead) j.deadOpener++
    if (played) j[playOf(v, card).dead ? 'dead' : 'led']++
    return
  }
  if (!v.hand.some(isJoker)) return
  const plain = v.legal.filter((a) => !isJoker(a.card))
  if (!plain.length) {
    j.noPlainReply++
    return
  }
  j.opportunities++
  if (!played) return
  j.optionalReplies++
  const last = v.trick.length === v.options.players - 1
  const takes = (c) => winner([...v.trick, playOf(v, c)], v.trump) === v.seat
  const partner = winner(v.trick, v.trump) % 2 === v.seat % 2
  const overtakes = takes(card)
  const alternatives = plain.filter((a) => takes(a.card))
  if (alternatives.length) j.plainWinner++
  const cheaper = alternatives.some((a) => !(card === 'JB' && a.card === 'A' + v.trump))
  if (cheaper) {
    j.cheaperNow++
    const side = v.seat % 2
    if (handTarget(v, side) - v.won[side] === v.hand.length) j.cheaperRunOut++
  }
  if (partner && overtakes) j.overPartner++
  // These three flags are disjoint. Only the last seat can be certain that
  // an alternative winner will stand without making any assumptions.
  if (!overtakes) j.losing++
  else if (last && partner) j.overSecurePartner++
  // The Hokom ace outranks black. Preserving that ace is not waste.
  else if (last && cheaper) {
    j.cheaperLast++
  } else return
  if (v.hand.filter((c) => !isJoker(c)).length >= 2) j.flagged++
}

function observeLead(v, card, leads) {
  if (v.trick.length) return
  leads.total++
  const fallen = new Set(v.tricks.flat().map((p) => p.card))
  const pack = deck(v.options)
  const promoted = v.hand.filter((c) => {
    const s = suit(c)
    return (
      s &&
      s !== v.trump &&
      rank(c) < 14 &&
      pack.every((h) => suit(h) !== s || rank(h) <= rank(c) || fallen.has(h))
    )
  })
  if (!promoted.length) return
  leads.available++
  if (promoted.includes(card)) leads.cashed++
  else if (suit(card) === v.trump) leads.drewTrump++
  else leads.other++
}

function board(opening, teams, policies, memo, cached) {
  let game = opening
  const moves = [],
    leads = { total: 0, available: 0, cashed: 0, drewTrump: 0, other: 0 },
    joker = jokerStats()
  let raises = 0
  while (!game.history.length) {
    const v = view(game, game.turn)
    // The policies are deterministic. Reuse decisions across the swapped
    // pair only for the very same policy and identical acting-seat view.
    const key = teams[v.seat % 2]
    const observation = JSON.stringify(v)
    let move = cached ? cached[moves.length] : memo[key].get(observation)
    if (cached) assert.ok(move, 'Incomplete baseline cache')
    if (!move) {
      const policy = policies[key]
      const before = performance.now()
      const action = policy(v)
      move = [action, Math.round((performance.now() - before) * 1000)]
    }
    memo[key].set(observation, move)
    const [action] = move
    if (action.type === 'bid' && action.bid && v.maker % 2 === v.seat % 2) raises++
    if (action.type === 'play') {
      observeJoker(v, action.card, joker)
      observeLead(v, action.card, leads)
    }
    moves.push(move)
    game = act(game, game.turn, action)
  }
  const { bid, team, points, made, malzoom } = game.history[0]
  joker.wonUnused = game.hands.reduce(
    (n, hand, seat) => n + (seat % 2 === team ? hand.filter(isJoker).length : 0),
    0,
  )
  if (cached) assert.equal(cached.length, moves.length)
  assert.ok(bid >= 5 && team >= 0)
  return { bid, team, points, made, malzoom, leads, joker, raises, moves }
}

async function runShard() {
  const old = await tsImport('../artifacts/ustad/base/bots.ts', import.meta.url)
  const policies = {
    normal: (v) => old.chooseAction(v, 'normal'),
    hard: (v) => old.chooseAction(v, 'hard'),
  }
  if (flags.sanad) {
    const prior = await tsImport('../artifacts/sanad/ustad/bots.ts', import.meta.url)
    policies.ustad = (v) => prior.chooseAction(v, 'hard')
    policies.ustadEasy = (v) => prior.chooseAction(v, 'easy')
  }
  if (!flags['baseline-only']) {
    const current = await tsImport('../src/game/bots.ts', import.meta.url)
    if (flags.sanad) policies.easy = (v) => current.chooseAction(v, 'easy')
    policies.candidate = (v) => current.chooseAction(v, 'hard')
  }
  const rows = []
  for (const mode of modes) {
    const options = { ...defaults, players: mode === '6' ? 6 : 4, old: mode === 'old' }
    const cached = {}
    for (const key of baselines) {
      const path = traceFile(mode, key, prefix)
      if (flags.cache && existsSync(path)) cached[key] = JSON.parse(readFileSync(path, 'utf8'))
    }
    for (let i = start + workerData; i < start + count; i += jobs) {
      const opening = createGame(options, prefix + i)
      const memo = Object.fromEntries(labels.map((key) => [key, new Map()]))
      const self = {},
        duels = {}
      for (const key of labels) {
        self[key] = board(opening, [key, key], policies, memo, cached[key]?.[i])
      }
      if (!flags['self-only'] && !flags['baseline-only']) {
        for (const key of opponents) {
          // Same cards, same dealer and first bid. Only the seats' policies
          // change. A duplicate pair is one observation for uncertainty.
          const even = board(opening, ['candidate', key], policies, memo)
          const odd = board(opening, [key, 'candidate'], policies, memo)
          duels[key] = [
            even.team === 0 ? even.points : -even.points,
            odd.team === 1 ? odd.points : -odd.points,
          ]
        }
      }
      rows.push({ mode, i, self, duels })
    }
  }
  parentPort.postMessage(rows)
}

function describe(records) {
  const metrics = {
    contracts: {},
    made: {},
    successes: 0,
    forcedBab: 0,
    madeForcedBab: 0,
    partnerRaises: 0,
    leads: { total: 0, available: 0, cashed: 0, drewTrump: 0, other: 0 },
    joker: jokerStats(),
  }
  const times = []
  for (const r of records) {
    metrics.contracts[r.bid] = (metrics.contracts[r.bid] ?? 0) + 1
    metrics.made[r.bid] = (metrics.made[r.bid] ?? 0) + Number(r.made)
    metrics.successes += Number(r.made)
    metrics.forcedBab += Number(r.malzoom && r.bid === 5)
    metrics.madeForcedBab += Number(r.malzoom && r.bid === 5 && r.made)
    metrics.partnerRaises += r.raises
    for (const key in metrics.leads) metrics.leads[key] += r.leads[key]
    for (const key in metrics.joker) metrics.joker[key] += r.joker[key]
    for (const [, us] of r.moves) times.push(us)
  }
  times.sort((a, b) => a - b)
  const at = (q) => times[Math.ceil(times.length * q) - 1]
  metrics.decisionUs = { count: times.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }
  return metrics
}

function estimate(values) {
  const n = values.length
  const mean = values.reduce((s, x) => s + x, 0) / n
  const variance = values.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)
  const margin = 1.96 * Math.sqrt(variance / n)
  const round = (x) => Number(x.toFixed(4))
  return { mean: round(mean), approx95: [round(mean - margin), round(mean + margin)] }
}

function compare(pairs) {
  const gains = pairs.flat()
  const wins = gains.filter((x) => x > 0).length
  const sum = (a, b) => a + b
  return {
    wins,
    losses: gains.length - wins,
    pointsFor: gains.filter((x) => x > 0).reduce(sum, 0),
    pointsAgainst: -gains.filter((x) => x < 0).reduce(sum, 0),
    winShare: estimate(pairs.map(([a, b]) => (Number(a > 0) + Number(b > 0)) / 2)),
    pointsPerDeal: estimate(pairs.map(([a, b]) => (a + b) / 2)),
  }
}

if (!isMainThread) await runShard()
else {
  mkdirSync('artifacts/ustad/base', { recursive: true })
  for (const name of ['rules', 'bots']) {
    writeFileSync(
      `artifacts/ustad/base/${name}.ts`,
      execFileSync('git', ['show', baseline + ':src/game/' + name + '.ts']),
    )
  }
  if (flags.sanad) {
    mkdirSync('artifacts/sanad/ustad', { recursive: true })
    for (const name of ['rules', 'bots', 'auction', 'forecast', 'inference']) {
      writeFileSync(
        `artifacts/sanad/ustad/${name}.ts`,
        execFileSync('git', ['show', ustad + ':src/game/' + name + '.ts']),
      )
    }
  }
  const shards = await Promise.all(
    Array.from(
      { length: jobs },
      (_, workerData) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(import.meta.filename, { workerData, argv: process.argv.slice(2) })
          worker.once('message', resolve)
          worker.once('error', reject)
          worker.once('exit', (code) => {
            if (code) reject(new Error('Benchmark worker exited ' + code))
          })
        }),
    ),
  )
  const result = {
    baseline,
    ustad: flags.sanad ? ustad : undefined,
    prefix,
    start,
    count,
    jobs,
    node: process.version,
    modes: {},
  }
  for (const mode of modes) {
    const rows = shards
      .flat()
      .filter((r) => r.mode === mode)
      .sort((a, b) => a.i - b.i)
    assert.deepEqual(
      rows.map((r) => r.i),
      Array.from({ length: count }, (_, i) => start + i),
    )
    const self = {},
      candidateVs = {}
    for (const key of labels) {
      self[key] = describe(rows.map((r) => r.self[key]))
      if (!baselines.includes(key)) continue
      if (flags.cache && !start) {
        const path = traceFile(mode, key, prefix)
        if (!existsSync(path) || JSON.parse(readFileSync(path, 'utf8')).length < count) {
          writeFileSync(path, JSON.stringify(rows.map((r) => r.self[key].moves)))
        }
      }
      if (rows[0].duels[key]) candidateVs[key] = compare(rows.map((r) => r.duels[key]))
    }
    result.modes[mode] = { self, candidateVs }
  }
  const json = JSON.stringify(result, null, 2) + '\n'
  if (flags.out) {
    mkdirSync(dirname(resolve(flags.out)), { recursive: true })
    writeFileSync(flags.out, json)
  } else process.stdout.write(json)
}
