# Ustad · أستاذ

New solo and friends tables start on **Expert**. Ranked uses the same player. You can still choose Easy or Regular. The lesson stays on Easy, and resuming a table keeps the chosen level.

## What changed

- **Who has it?** An ordinary off-suit discard proves a void in the printed suit. A joker proves no such thing. Every seat gets separate estimates for length and high cards. An early pass, a forced Bab, bidding over a partner, drawing Hokom, discarding a high card and declining a winner on the last reply carry different weight. Cards already spent explain part of the original bid.
- **How high?** Expert compares up to two plausible Hokom suits with 56 possible deals. The same possible deals price all the calls. Bawan gets a separate run with permission to lead jokers. A raise over a partner needs extra support. The bot protects a partner's match-winning bid, prices a double loss through the scoring engine and checks both target and Kout. It reconsiders Hokom after the remaining calls.
- **What to play?** Expert tracks the strongest cards left, including a king promoted by the ace falling. It can draw Hokom to free a partner's side winners or keep the lead with a partner. All levels save jokers behind a winning teammate when an ordinary reply exists. A last-seat winner can be taken cheaply. A joker can still be cashed to avoid a dead lead. Expert compares candidate lines on the same samples and searches legal replies to settlement in the last three hands in four-seat games and last two in Bo 6.
- **What can it see?** Only its own seat view. No deal seed, commitment, receipt, hidden hands or discarded Hamam hands feed decisions. A hard constraint must follow from the public play, the seat's hand or the deal rules. Human signals only change probabilities. The sampler respects hand sizes and the Jack-or-higher requirement for current deals. The server still schedules and validates online moves. The solo worker can prepare a move but cannot advance the game. A stale answer is ignored. If the worker fails or is late, the timer runs the same policy locally.

## Results

The final head-to-head and self-play use fresh boards `ustad-v1/400` through `ustad-v1/799`. The first 400 were used to diagnose endgame mistakes and separately score the readers. The comparison is pinned to integration commit `c31a0420a6390837c257975767eaf728171e3ef4`. **Regular** was the default for solo and friends, **previous Expert** was the ranked policy. All three play under the same current rules.

### Head-to-head

Each row uses 400 opening deals played twice, switching team assignments on precisely the same cards, dealer and first caller. Each deal starts at 0–0. Intervals use the 400 pair averages as observations. The point margin includes actual penalties and rewards. Wins here count individual deals. These tests do not measure full-match win rate or strength against human teams.

| Mode | New Expert vs | Won | Lost | Share | Approx. 95% interval | Points for / against | Margin per deal |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Regular | 491 | 309 | 61.4% | 58.8%–63.9% | 2930 / 1997 | 1.17 |
| Bo 4 | Previous Expert | 404 | 396 | 50.5% | 48.1%–52.9% | 2685 / 2445 | 0.30 |
| Bo 6 | Regular | 439 | 361 | 54.9% | 52.4%–57.4% | 2995 / 2344 | 0.81 |
| Bo 6 | Previous Expert | 415 | 385 | 51.9% | 49.5%–54.2% | 2678 / 2544 | 0.17 |
| Old Kout | Regular | 547 | 253 | 68.4% | 65.5%–71.2% | 2883 / 1291 | 1.99 |
| Old Kout | Previous Expert | 416 | 384 | 52.0% | 49.5%–54.5% | 2259 / 2047 | 0.27 |

The result against the previous default is clear in each mode. New Expert also finished ahead of previous Expert in points and deals in all three modes, though each interval against previous Expert includes 50%. The smaller advantage needs more data to establish in each mode.

### Bidding and making the call

Each policy plays all seats on the same 400 deals per mode. The columns count final contracts, including compulsory Bab. The last column counts raises over a teammate. The make rate depends on both the bidding team and the defenders. Old Kout has eight cards per player and no jokers.

| Mode | Bot | Bab | 6 | 7 | 8 | Bawan | Made | Make rate | Forced Bab | Partner raises |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Regular | 334 | 62 | 4 | 0 | 0 | 313 | 78.3% | 153 | 0 |
| Bo 4 | Previous Expert | 285 | 94 | 20 | 0 | 1 | 319 | 79.8% | 39 | 0 |
| Bo 4 | **New Expert** | 268 | 79 | 45 | 6 | 2 | 316 | 79.0% | 39 | 23 |
| Bo 6 | Regular | 271 | 116 | 12 | 1 | 0 | 309 | 77.3% | 18 | 0 |
| Bo 6 | Previous Expert | 330 | 64 | 6 | 0 | 0 | 313 | 78.3% | 21 | 0 |
| Bo 6 | **New Expert** | 290 | 76 | 32 | 1 | 1 | 307 | 76.8% | 9 | 29 |
| Old Kout | Regular | 399 | 1 | 0 | 0 | — | 236 | 59.0% | 378 | 0 |
| Old Kout | Previous Expert | 339 | 48 | 10 | 3 | — | 312 | 78.0% | 55 | 0 |
| Old Kout | **New Expert** | 306 | 77 | 14 | 3 | — | 318 | 79.5% | 39 | 16 |

Across the 1,200 self-play deals, new Expert called 7 or higher 104 times, up from 40 for previous Expert and 17 for Regular. The corresponding make rates across all bids were 78.4%, 78.7% and 71.5%. A higher make rate alone does not tell us whether a player should have bid more.

### When the opener has a joker and a long suit

A separate [opening survey](openings.json) checks the first seat after all redraws across 10,000 more deals per mode. It includes **every** hand with a joker and at least four printed cards of one suit including its ace. The first three qualifying examples per mode are in the file. These are initial calls, before anyone else can bid.

| Mode | Bot | Pass | Bab | 6 | 7 | 8 | Bawan | 7 or higher |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Bo 4 · 697 | Regular | 131 | 361 | 186 | 19 | 0 | 0 | 2.7% |
| | Previous Expert | 6 | 391 | 221 | 76 | 0 | 3 | 11.3% |
| | **New Expert** | 11 | 346 | 148 | 163 | 8 | 21 | **27.5%** |
| Bo 6 · 372 | Regular | 0 | 193 | 148 | 29 | 2 | 0 | 8.3% |
| | Previous Expert | 5 | 266 | 90 | 11 | 0 | 0 | 3.0% |
| | **New Expert** | 2 | 190 | 99 | 76 | 2 | 3 | **21.8%** |

### Joker use

Each opportunity is a reply to a live lead with a choice between a joker and at least one legal ordinary card. “Over partner” counts any optional joker overtaking a teammate. “Cheaper” counts last replies where a cheaper ordinary winner was available, including deliberate late cashes. The Hokom ace outranks the black joker. “Flagged” counts an optional joker that cannot beat the current winner, overtakes a winning teammate in last seat or passes up a cheaper last-seat winner. It excludes hands with just one ordinary card left, where saving the joker may strand it on lead. Dead leads are separate. The screen errs on the side of flagging borderline plays. In [two regression deals](../../../tests/ustad.test.ts), the bot needs every remaining hand and playing a cheaper card would leave it on lead with a dead joker several hands later. Both alternatives are played out in the tests.

| Mode | Bot | Opportunities | Joker replies | Over partner | Cheaper | Losing | Dead | Flagged |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Regular | 1534 | 636 | 7 | 2 | 0 | 0 | 2 |
| Bo 4 | Previous Expert | 2486 | 645 | 24 | 38 | 0 | 0 | 35 |
| Bo 4 | **New Expert** | 2203 | 602 | 0 | 8 | 0 | 6 | 5 |
| Bo 6 | Regular | 1842 | 669 | 12 | 2 | 0 | 3 | 3 |
| Bo 6 | Previous Expert | 2685 | 651 | 29 | 18 | 0 | 2 | 17 |
| Bo 6 | **New Expert** | 2489 | 617 | 0 | 2 | 0 | 2 | 1 |

Across the two modes, optional overtakes dropped from 53 for previous Expert to zero. Flagged plays went from 52 in 5,171 opportunities to 6 in 4,692. A remaining tradeoff is that dead joker openings rose from 2 to 8 in these games. A forced dead lead can result from conserving a joker behind a partner or running out of live leads.

[Raw results](benchmark.json) include per-call makes, forced Bab, chances to save a joker, points, uncertainty estimates and timings. Timing in the parallel process includes CPU contention. See the browser measurements below for latency.

### Reading the table

[Ownership predictions](reading.json) compare the two readers on **6,694** common positions from the previous bots' games. Both receive the same view of the second player to act in hands 1, 3, 5, 7 and 9 when reached, with 48 samples requested per reader. The scorer consults actual ownership only after both predictions. For each unseen target and possible owner, it compares the estimated probability with the observed 0 or 1. Reductions in mean squared error are relative to previous Expert. Repeated views of the same deal are correlated.

| Mode | Self-play trace | Paired positions | Joker error reduction | Hokom A/K error reduction |
|---|---|---:|---:|---:|
| Bo 4 | Regular | 1,129 | 15.18% | 2.88% |
| Bo 4 | Previous Expert | 1,404 | 9.56% | 6.93% |
| Bo 6 | Regular | 1,201 | 7.96% | 2.76% |
| Bo 6 | Previous Expert | 1,439 | 6.38% | 4.18% |
| Old Kout | Regular | 599 | — | 0.39% |
| Old Kout | Previous Expert | 922 | — | 13.20% |

### Browser decision time

Production Expert policy in Chromium at 390 × 844, 4× CPU slowdown, one warm-up then 24 deals per mode, excluding decisions with only one legal move. Times are 95th percentiles for direct calls to the fallback path. The new Hokom choice spends time on a second simulation after the auction. The usual worker runs during the 850–1,250 ms bot pause. [Before](before/latency.json) · [After](after/latency.json). These are emulated measurements. No physical phone measurement is claimed.

| Mode | Bid, ms | Hokom choice, ms | Play, ms |
|---|---:|---:|---:|
| Bo 4 | 257.6 → 16.6 | 0.1 → 9.9 | 204.5 → 20.6 |
| Bo 6 | 255.4 → 22.6 | 0.1 → 14.8 | 211.2 → 28.1 |
| Old Kout | 56.6 → 11.0 | 0.1 → 11.3 | 98.0 → 16.0 |

## On screen

Each clip follows the selected level into a real table and the first bot calls. Captures show the default change before the final late-game and Bo 6 bidding adjustments. Solo uses Bo 4, private uses Bo 6 on a disposable local SpacetimeDB. Live deals vary between recordings. All three modes have automated full solo match and scheduled online seat checks.

| Screen | Solo before | Solo after | Private before | Private after |
| --- | --- | --- | --- | --- |
| العربية · تلفون | [Setup](before/ar-phone/solo-settings.webp) · [Table](before/ar-phone/solo-table.webp) · [Clip](before/ar-phone/solo.mp4) | [Setup](after/ar-phone/solo-settings.webp) · [Table](after/ar-phone/solo-table.webp) · [Clip](after/ar-phone/solo.mp4) | [Setup](before/ar-phone/private-settings.webp) · [Table](before/ar-phone/private-table.webp) · [Clip](before/ar-phone/private.mp4) | [Setup](after/ar-phone/private-settings.webp) · [Table](after/ar-phone/private-table.webp) · [Clip](after/ar-phone/private.mp4) |
| Phone · English | [Setup](before/en-phone/solo-settings.webp) · [Table](before/en-phone/solo-table.webp) · [Clip](before/en-phone/solo.mp4) | [Setup](after/en-phone/solo-settings.webp) · [Table](after/en-phone/solo-table.webp) · [Clip](after/en-phone/solo.mp4) | [Setup](before/en-phone/private-settings.webp) · [Table](before/en-phone/private-table.webp) · [Clip](before/en-phone/private.mp4) | [Setup](after/en-phone/private-settings.webp) · [Table](after/en-phone/private-table.webp) · [Clip](after/en-phone/private.mp4) |
| العربية · كمبيوتر | [Setup](before/ar-desktop/solo-settings.webp) · [Table](before/ar-desktop/solo-table.webp) · [Clip](before/ar-desktop/solo.mp4) | [Setup](after/ar-desktop/solo-settings.webp) · [Table](after/ar-desktop/solo-table.webp) · [Clip](after/ar-desktop/solo.mp4) | [Setup](before/ar-desktop/private-settings.webp) · [Table](before/ar-desktop/private-table.webp) · [Clip](before/ar-desktop/private.mp4) | [Setup](after/ar-desktop/private-settings.webp) · [Table](after/ar-desktop/private-table.webp) · [Clip](after/ar-desktop/private.mp4) |
| Desktop · English | [Setup](before/en-desktop/solo-settings.webp) · [Table](before/en-desktop/solo-table.webp) · [Clip](before/en-desktop/solo.mp4) | [Setup](after/en-desktop/solo-settings.webp) · [Table](after/en-desktop/solo-table.webp) · [Clip](after/en-desktop/solo.mp4) | [Setup](before/en-desktop/private-settings.webp) · [Table](before/en-desktop/private-table.webp) · [Clip](before/en-desktop/private.mp4) | [Setup](after/en-desktop/private-settings.webp) · [Table](after/en-desktop/private-table.webp) · [Clip](after/en-desktop/private.mp4) |

## Reproduce

Use Node 22 and a checkout with the baseline commit available. Install the lockfile dependencies with `npm ci`. The cache below stores only baseline self-play moves and timings under ignored `artifacts/ustad/base`. The separate reader comparison uses the baseline cache. Head-to-head runs independently.

```sh
npm run verify
npm run server:test -- --upgrade
npm run match
node scripts/bot-bench.mjs --start 400 --deals 400 --jobs 3 --out artifacts/ustad/benchmark.json
node scripts/bot-bench.mjs --baseline-only --cache --jobs 3 --deals 400 --out artifacts/ustad/traces.json
node scripts/bot-reading.mjs --deals 400 --out artifacts/ustad/reading.json
node scripts/bot-openings.mjs > artifacts/ustad/openings.json
node scripts/ustad-speed.mjs 24 4
```

For before/after captures, build both checkouts with `npm run build`. Start the matching checkout's disposable server with `KOUT_DEV_PORT=3181 bash server/verify.sh --serve`. From the new checkout, run the commands for that build. Stop the first server before switching checkouts. Use Playwright Chromium and FFmpeg, setting `CHROMIUM_PATH` if using a system browser. The recordings go under `artifacts/ustad/review` by default.

```sh
# Previous checkout
GALLERY_ROOT=/absolute/path/to/c31a042 node scripts/ustad-speed.mjs 24 4
KOUT_DEV_PORT=3181 GALLERY_ROOT=/absolute/path/to/c31a042 REEL=compact node scripts/ustad.mjs --before
# Current checkout
KOUT_DEV_PORT=3181 REEL=compact node scripts/ustad.mjs
```
