// Measure the production bot on the browser thread from a real seat view.
// node scripts/ustad-speed.mjs [deals per mode] [CPU slowdown factor]
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from 'vite'

const deals = Number(process.argv[2] ?? 24)
const rate = Number(process.argv[3] ?? 4)
assert(Number.isSafeInteger(deals) && deals > 0)
assert(Number.isFinite(rate) && rate >= 1)

// The test entry only bundles existing exports. It never ships with the game.
const entry = 'ustad-speed'
const output = await build({
  root: process.env.GALLERY_ROOT,
  configFile: false,
  logLevel: 'silent',
  plugins: [
    {
      name: entry,
      resolveId: (id) => (id.endsWith('/' + entry) ? '\0' + entry : null),
      load: (id) =>
        id === '\0' + entry
          ? `export { chooseAction } from '/src/game/bots.ts'
         export { createGame, defaults, view, act } from '/src/game/rules.ts'`
          : null,
    },
  ],
  build: { write: false, lib: { entry, name: 'Kout', formats: ['iife'] } },
})

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const viewport = { width: 390, height: 844 }
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  await page.addScriptTag({ content: output[0].output.find((asset) => asset.type === 'chunk').code })
  const results = []
  for (const [players, old] of [
    [4, false],
    [6, false],
    [4, true],
  ]) {
    const phases = await page.evaluate(
      async ({ players, old, deals }) => {
        const { chooseAction, createGame, defaults, view, act } = window.Kout
        const options = { ...defaults, players, old, difficulty: 'hard' }
        const phases = { bid: [], trump: [], play: [] }
        for (let i = -1; i < deals; i++) {
          let game = createGame(options, 'ustad-speed/' + i)
          while (!game.history.length) {
            const v = view(game, game.turn)
            const start = performance.now()
            const action = chooseAction(v, v.options.difficulty)
            const elapsed = performance.now() - start
            // Omit the warmup deal and positions without a decision.
            if (i >= 0 && v.legal.length > 1) phases[v.phase].push(elapsed)
            game = act(game, v.seat, action)
            await scheduler.yield()
          }
        }
        return phases
      },
      { players, old, deals },
    )
    for (const [phase, elapsed] of Object.entries(phases)) {
      assert(elapsed.length)
      elapsed.sort((a, b) => a - b)
      const pct = (n) => Number(elapsed[Math.ceil((n * elapsed.length) / 100) - 1].toFixed(1))
      results.push({
        players,
        old,
        phase,
        decisions: elapsed.length,
        p50: pct(50),
        p95: pct(95),
        max: pct(100),
      })
    }
  }
  console.log(
    JSON.stringify(
      {
        browser: 'Chromium ' + browser.version(),
        viewport,
        cpuSlowdown: rate,
        dealsPerMode: deals,
        measured: 'Expert chooseAction, milliseconds, one warmup deal per mode, excludes single legal moves',
        results,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
