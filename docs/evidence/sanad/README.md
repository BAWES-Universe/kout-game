# Sanad · سند

**An unused joker is fine.** Take the last win you need with a seven if you can. The deal ends there. The only reason to spend a joker early to prevent يخيس is the risk of actually having to lead it before settlement. The same reasoning applies when defending. [Replayed examples](../../../tests/sanad.test.ts) cover both jokers, both teams and all levels.

## Four decisions to watch

Each pair starts from the same legal saved position in the actual client, with the same seat to act. The only change is the build. The clips show the decision. The tests play the line to settlement and verify the receipt.

| Position | Ustad | Sanad | Why |
| --- | --- | --- | --- |
| Bo 6 · clubs | Black joker | A♣ | Facing 9♣, 6♣, 4♣, the ace holds. Two hands later, black wins the next club lead. |
| Bo 4 · hearts | A♣ | K♥ | A♥ has fallen. Cash its successor and keep the club ace. |
| Old Kout · spades | A♦ | K♠ | A♠ has fallen. Cash the king while retaining the Hokom ace. |
| Easy Bo 4 · three to go | Q♣ | Red joker | All three are needed. Taking with Q♣ first strands red on lead. Red first leaves both queens to win. Both lines were played out with Sanad continuing. |

| Before and after | Bo 6 | Bo 4 | Old Kout | Lesson |
| --- | --- | --- | --- | --- |
| [AR phone · before](before/ar-phone/) | [Still](before/ar-phone/save.webp) · [Clip](before/ar-phone/save.mp4) | [Still](before/ar-phone/king.webp) · [Clip](before/ar-phone/king.mp4) | [Still](before/ar-phone/old.webp) · [Clip](before/ar-phone/old.mp4) | [Still](before/ar-phone/lesson.webp) · [Clip](before/ar-phone/lesson.mp4) |
| [AR phone · after](after/ar-phone/) | [Still](after/ar-phone/save.webp) · [Clip](after/ar-phone/save.mp4) | [Still](after/ar-phone/king.webp) · [Clip](after/ar-phone/king.mp4) | [Still](after/ar-phone/old.webp) · [Clip](after/ar-phone/old.mp4) | [Still](after/ar-phone/lesson.webp) · [Clip](after/ar-phone/lesson.mp4) |
| [EN phone · before](before/en-phone/) | [Still](before/en-phone/save.webp) · [Clip](before/en-phone/save.mp4) | [Still](before/en-phone/king.webp) · [Clip](before/en-phone/king.mp4) | [Still](before/en-phone/old.webp) · [Clip](before/en-phone/old.mp4) | [Still](before/en-phone/lesson.webp) · [Clip](before/en-phone/lesson.mp4) |
| [EN phone · after](after/en-phone/) | [Still](after/en-phone/save.webp) · [Clip](after/en-phone/save.mp4) | [Still](after/en-phone/king.webp) · [Clip](after/en-phone/king.mp4) | [Still](after/en-phone/old.webp) · [Clip](after/en-phone/old.mp4) | [Still](after/en-phone/lesson.webp) · [Clip](after/en-phone/lesson.mp4) |
| [AR desktop · before](before/ar-desktop/) | [Still](before/ar-desktop/save.webp) · [Clip](before/ar-desktop/save.mp4) | [Still](before/ar-desktop/king.webp) · [Clip](before/ar-desktop/king.mp4) | [Still](before/ar-desktop/old.webp) · [Clip](before/ar-desktop/old.mp4) | [Still](before/ar-desktop/lesson.webp) · [Clip](before/ar-desktop/lesson.mp4) |
| [AR desktop · after](after/ar-desktop/) | [Still](after/ar-desktop/save.webp) · [Clip](after/ar-desktop/save.mp4) | [Still](after/ar-desktop/king.webp) · [Clip](after/ar-desktop/king.mp4) | [Still](after/ar-desktop/old.webp) · [Clip](after/ar-desktop/old.mp4) | [Still](after/ar-desktop/lesson.webp) · [Clip](after/ar-desktop/lesson.mp4) |
| [EN desktop · before](before/en-desktop/) | [Still](before/en-desktop/save.webp) · [Clip](before/en-desktop/save.mp4) | [Still](before/en-desktop/king.webp) · [Clip](before/en-desktop/king.mp4) | [Still](before/en-desktop/old.webp) · [Clip](before/en-desktop/old.mp4) | [Still](before/en-desktop/lesson.webp) · [Clip](before/en-desktop/lesson.mp4) |
| [EN desktop · after](after/en-desktop/) | [Still](after/en-desktop/save.webp) · [Clip](after/en-desktop/save.mp4) | [Still](after/en-desktop/king.webp) · [Clip](after/en-desktop/king.mp4) | [Still](after/en-desktop/old.webp) · [Clip](after/en-desktop/old.mp4) | [Still](after/en-desktop/lesson.webp) · [Clip](after/en-desktop/lesson.mp4) |

## What the bot knows

- **Only the acting seat's cards and public events.** A missing printed suit can be proved by an ordinary discard. A joker reply proves no void. The public auction, lead, cost of following and willingness to let a winner go adjust probabilities seat by seat. Passing up a winner on the last reply when either side can close is stronger evidence than ducking early. Even then, a player could have saved it. Hypothetical hands respect remaining counts and current Hamam constraints.
- **The price of passing.** Expert compares plausible Hokom suits over up to 112 sampled deals, rechecking close suits on up to 80 after the auction. In Bo 4 and Bo 6 it also tries defending a competing call below eight over up to 40 of the same deals. Each hypothetical caller chooses Hokom from their own sampled cards. An affordable overcall gets less credit when defending looks good. Long suits headed by ace and king with support justify more sevens. The bot considers target score, Kout, forced Bab, partner, Bawan and its separate lead permission. Old Kout keeps separate prices and thresholds.
- **Which card to spend.** Prefer a promoted side winner once the higher cards have fallen. Weigh drawing Hokom, a safe return and the actual chance of closing. Avoid overtaking a partner with a joker when a plain reply exists. Save a joker behind a cheaper sure winner unless the remaining target and exits justify cashing it. Late decisions compare possible routes to settlement, including on Easy when holding a joker. Expert searches legal continuations on sampled deals with up to three cards left in four seats, two in six. Simulated teammates also respect the partner rule.
- **One policy.** Solo's worker and fallback and SpacetimeDB's scheduled bot use the same code. The server smoke test compares every scheduled move through settlement with a local replay and checks every connected human's projection. Tests guard the decision boundary and verify reproducibility. No rule, schema, receipt format, existing difficulty selection or player-facing copy changed.

## Team against team

[Bo 4](bo4.json) · [Bo 6](bo6.json) · [Old Kout](old.json)

Bo 4 and Old Kout use 600 boards each, `sanad-v1/600` through `sanad-v1/1199`. The first Bo 6 policy made 19 of 37 sevens on those boards. We then revised **only** Bo 6 bidding. It now distinguishes cards that can actually lead Hokom from jokers that can win replies and gives extra weight to an unbroken run from the ace. The Bo 6 results below use 1,200 fresh boards, `sanad-v1/1200` through `sanad-v1/2399`. Earlier boards and separate development deals informed policy choices.

Ustad is pinned at `a8c7d09`, previous Expert and Regular at `c31a042`. Each opponent plays both sides of every deal with identical cards, dealer and first caller. That is 14,400 head-to-head deals. Both policies use the current rules. Each deal starts at 0–0. The 95% intervals use a normal approximation on the 600 or 1,200 pair averages in each row. Points include actual rewards and penalties. These are deal results against specific bots. The full matches below are a separate experiment. No human benchmark was run.

| Mode | Sanad vs | Wins / losses | Share | Approx. 95% | Points for / against | Net per deal |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Ustad | 634 / 566 | 52.8% | 51.1%–54.6% | 3958 / 3864 | +0.08 |
| Bo 4 | Previous Expert | 616 / 584 | 51.3% | 49.4%–53.3% | 3870 / 3788 | +0.07 |
| Bo 4 | Regular | 760 / 440 | 63.3% | 61.3%–65.4% | 4232 / 2964 | +1.06 |
| Bo 6 | Ustad | 1207 / 1193 | 50.3% | 49.0%–51.6% | 8068 / 7843 | +0.09 |
| Bo 6 | Previous Expert | 1257 / 1143 | 52.4% | 51.0%–53.7% | 8026 / 7216 | +0.34 |
| Bo 6 | Regular | 1371 / 1029 | 57.1% | 55.7%–58.5% | 9166 / 6529 | +1.10 |
| Old Kout | Ustad | 613 / 587 | 51.1% | 49.6%–52.6% | 3347 / 3277 | +0.06 |
| Old Kout | Previous Expert | 625 / 575 | 52.1% | 50.1%–54.1% | 3390 / 3132 | +0.21 |
| Old Kout | Regular | 800 / 400 | 66.7% | 64.2%–69.1% | 4248 / 2025 | +1.85 |

Sanad won more deals and scored more points in each row. Against Ustad the clearest difference was in Bo 4. The Bo 6 and Old Kout intervals include 50%. The small point margins leave room for substantial uncertainty.

### Full matches against Ustad

[All outcomes](matches.json) · 24 fresh seeds per mode, with Sanad playing each team once on the same initial deal. The target is 101 with default Kout and first-deal Bawan endings. Later deals can diverge with the trailing-team rule. Each game must replay to the identical final state. Sanad won 81 of 144 matches over 3,979 deals. This is a small check on score-aware play. The pair column counts each seed once regardless of game length.

| Mode | Wins / matches | Total deals | Pairs won twice / split / lost twice |
| --- | ---: | ---: | ---: |
| Bo 4 | 26 / 48 | 1215 | 7 / 12 / 5 |
| Bo 6 | 25 / 48 | 1262 | 7 / 11 / 6 |
| Old Kout | 30 / 48 | 1502 | 8 / 14 / 2 |

## Bidding

Each policy plays itself on all the same opening cards in that mode, 600 deals each in Bo 4 and Old Kout, 1,200 in Bo 6. Cells give **made / final bids**, including Malzoom. The denominator shows the distribution. Sevens and above include Bawan. A dash means no observations. Rare eights and Bawans are too sparse to infer a stable success rate.

| Mode | Policy | Bab | 6 | 7 | 8 | Bawan | 7+ share | 7+ made | Overall made |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Regular | 407 / 523 | 65 / 74 | 2 / 3 | – | – | 0.5% | 66.7% | 79.0% |
| Bo 4 | Previous Expert | 382 / 450 | 97 / 131 | 11 / 16 | 0 / 1 | 2 / 2 | 3.2% | 68.4% | 82.0% |
| Bo 4 | Ustad | 334 / 432 | 86 / 110 | 35 / 49 | 1 / 3 | 2 / 6 | 9.7% | 65.5% | 76.3% |
| Bo 4 | **Sanad** | 356 / 458 | 71 / 81 | 39 / 58 | 1 / 3 | – | 10.2% | 65.6% | 77.8% |
| Bo 6 | Regular | 633 / 800 | 269 / 353 | 36 / 47 | – | – | 3.9% | 76.6% | 78.2% |
| Bo 6 | Previous Expert | 787 / 990 | 146 / 194 | 14 / 16 | – | – | 1.3% | 87.5% | 78.9% |
| Bo 6 | Ustad | 670 / 885 | 158 / 221 | 50 / 87 | 2 / 5 | 1 / 2 | 7.8% | 56.4% | 73.4% |
| Bo 6 | **Sanad** | 726 / 965 | 130 / 171 | 37 / 61 | 2 / 3 | – | 5.3% | 60.9% | 74.6% |
| Old Kout | Regular | 328 / 599 | 1 / 1 | – | – | – | 0.0% | – | 54.8% |
| Old Kout | Previous Expert | 382 / 500 | 69 / 83 | 9 / 12 | 5 / 5 | – | 2.8% | 82.4% | 77.5% |
| Old Kout | Ustad | 329 / 448 | 108 / 128 | 10 / 16 | 7 / 8 | – | 4.0% | 70.8% | 75.7% |
| Old Kout | **Sanad** | 334 / 444 | 107 / 132 | 17 / 20 | 4 / 4 | – | 4.0% | 87.5% | 77.0% |

Sanad made a larger share of its contracts in all three modes against itself. In Bo 6, 7+ calls became more selective, falling from 94 to 64. Their success rate rose from 56.4% to 60.9%, still below the two-thirds break-even rate of a voluntary seven with a double penalty. The earlier Expert made 78.9% overall while taking only 16 sevens or higher. No Sanad Bawan appeared in this self-play set. The regression suite includes an opening worth Bawan, and the full-match comparison includes a first-deal Bawan ending.

### Is it worth opening Bab to make the other team go to six?

[Paired experiment](pressure.json) · 600 separate openings per mode on `sanad-pressure/0…599`. For each hand where Sanad would open Bab or pass, replay both choices and let all later players decide freely. Hands strong enough to open higher are excluded. “Left on Bab” shows how often the opener made five when nobody raised. “Broke six” counts the opponents’ final sixes that failed after Bab. “Pushed” restricts that to deals where the opponents would have taken five after Taf and six after Bab. This can change which opponent bids. Net points are totals from the first caller's team perspective. The two rows for each mode have different hands. Compare choices **within** a row.

| Mode | Bot would | Deals | Left on Bab, made / kept | Broke six / their sixes | Broke / pushed | Net with Bab | Net with Taf | Better / same / worse with Bab |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Bab | 271 | 183 / 242 | 2 / 9 | 0 / 1 | 307 | 304 | 88 / 69 / 114 |
| Bo 4 | Taf | 297 | 119 / 239 | 3 / 17 | 0 / 0 | -594 | -318 | 78 / 63 / 156 |
| Bo 6 | Taf | 345 | 165 / 314 | 4 / 18 | 1 / 3 | -705 | -231 | 79 / 88 / 178 |
| Bo 6 | Bab | 226 | 156 / 205 | 6 / 10 | 1 / 1 | 390 | 399 | 61 / 60 / 105 |
| Old Kout | Bab | 280 | 177 / 234 | 7 / 32 | 3 / 8 | 557 | -101 | 96 / 149 / 35 |
| Old Kout | Taf | 289 | 105 / 225 | 4 / 44 | 2 / 13 | -253 | -525 | 69 / 165 / 55 |

Bab sets the minimum raise. Everyone can still pass. On Bo 6 board 530, opening Bab earned **12** for breaking six. Passing earned **10** for breaking five. On Bo 4 board 0 the opener was left to make five and did. A missed voluntary Bab would give away ten. Old Kout awards six for breaking six. In the final Bo 6 run the opponents took six after Bab on ten of the 226 hands where Sanad would open Bab. Only one of those ten became a five for the other team after Taf. Forcing Bab on the 345 hands Sanad passed cost 474 net points. The bidding policy evaluates what it can make and how well it can defend a bid already on the table. It never assumes the next opponent will raise.

## Promoted side winners

Count a chance once per lead when a non-ace side card in hand has **every higher card of its suit publicly down**. A king under our own ace does not count. “Other” includes a different side lead or a joker. Deferring a winner can be correct, particularly when drawing Hokom or returning to a partner.

| Mode | Policy | Total leads | Chances | Cashed | Used given chance | Drew Hokom | Other | Deferred / all leads |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Previous Expert | 4532 | 1002 | 466 | 46.5% | 211 | 325 | 11.8% |
| Bo 4 | Ustad | 4470 | 980 | 633 | 64.6% | 154 | 193 | 7.8% |
| Bo 4 | **Sanad** | 4586 | 1018 | 881 | 86.5% | 69 | 68 | 3.0% |
| Bo 6 | Previous Expert | 9069 | 1358 | 638 | 47.0% | 309 | 411 | 7.9% |
| Bo 6 | Ustad | 8855 | 1290 | 867 | 67.2% | 213 | 210 | 4.8% |
| Bo 6 | **Sanad** | 9097 | 1349 | 1269 | 94.1% | 55 | 25 | 0.9% |
| Old Kout | Previous Expert | 4102 | 756 | 332 | 43.9% | 208 | 216 | 10.3% |
| Old Kout | Ustad | 4011 | 766 | 478 | 62.4% | 173 | 115 | 7.2% |
| Old Kout | **Sanad** | 4012 | 683 | 553 | 81.0% | 87 | 43 | 3.2% |

## Joker discipline

Counts per 600 self-play deals in Bo 4 and 1,200 in Bo 6. “Plain wins now” includes any legal ordinary winner at the moment of play. “Cheaper” excludes the Hokom ace when black was played because that ace outranks black. “Need all” and “last seat” are overlapping subsets of “cheaper”. Only last seat has no later reply. Even there, saving a joker can force a dead lead when the team needs every remaining hand. “Over partner” counts optional overtakes. “Dead” counts actual dead openings. “Unused” counts individual jokers held by the winning side at settlement. Old Kout has no jokers.

| Mode | Policy | Plain wins now | Cheaper | Need all | Last seat | Over partner | Dead | Unused |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | Previous Expert | 201 | 184 | 33 | 56 | 26 | 1 | 182 |
| Bo 4 | Ustad | 67 | 51 | 11 | 6 | 0 | 5 | 222 |
| Bo 4 | **Sanad** | 36 | 25 | 10 | 10 | 0 | 2 | 217 |
| Bo 4 | Ustad Easy | 123 | 106 | 14 | 2 | 0 | 16 | 156 |
| Bo 4 | Sanad Easy | 26 | 12 | 6 | 4 | 0 | 4 | 168 |
| Bo 6 | Previous Expert | 396 | 368 | 68 | 42 | 61 | 3 | 306 |
| Bo 6 | Ustad | 114 | 98 | 20 | 5 | 0 | 14 | 407 |
| Bo 6 | **Sanad** | 45 | 34 | 21 | 8 | 0 | 6 | 460 |
| Bo 6 | Ustad Easy | 267 | 250 | 33 | 4 | 0 | 42 | 235 |
| Bo 6 | Sanad Easy | 64 | 44 | 30 | 3 | 0 | 10 | 254 |

Expert dead openings fell from 19 to 8 and Easy from 58 to 14. Both Experts had zero optional joker overtakes of a winning partner. The broad cheaper-winner count fell from 149 to 59. The last-seat subset went up from 11 to 18. The following replay check tests what those decisions actually cost.

### What if the bot had saved the joker?

[Every replayed decision](exits.json) · For each Sanad Expert “cheaper” case, identify the cheapest ordinary card currently ahead using the acting seat's view. Branch at that decision, play that card, then let the same policies finish the deal. Record the winner and any later dead openings by that team in both lines. This compares one alternative per decision using the actual continuation. Hindsight is available only in the offline evaluator. Equal outcomes do not prove that the more expensive card was necessary.

| Mode | Decisions | Only joker wins deal | Only cheaper card wins deal | Same result | Later dead lead with joker / cheaper |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bo 4 | 25 | 3 | 0 | 22 | 0 / 7 |
| Bo 6 | 34 | 5 | 0 | 29 | 0 / 13 |

## Reading the table

[Ownership predictions](reading.json) · On Ustad play from development boards 0–599, both readers submitted probabilities from the identical second seat to play on alternating hands, up to 48 samples per reader. Only then did the evaluator check ownership against the deal. Mean squared error per unseen card and other seat is the Brier score, where lower is better. Multiple predictions within a deal are correlated.

| Mode | Card | Cards observed | Ustad | Sanad | Relative error reduction |
| --- | --- | ---: | ---: | ---: | ---: |
| Bo 4 | Hokom ace or king | 1617 | 0.191985 | 0.188149 | 2% |
| Bo 4 | Joker | 2511 | 0.182016 | 0.176135 | 3.23% |
| Bo 6 | Hokom ace or king | 2079 | 0.142167 | 0.140551 | 1.14% |
| Bo 6 | Joker | 2669 | 0.147755 | 0.145851 | 1.29% |
| Old Kout | Hokom ace or king | 1289 | 0.192608 | 0.190137 | 1.28% |

## Decision time

[Browser timings](speed.json) · Chromium at 390 × 844 with 4× CPU slowdown. One warm-up and 24 measured deals per mode. Direct Expert decisions, excluding single legal moves. Solo normally prepares Expert decisions in a worker. These figures measure computation in emulation. They do not measure real-device frame rates.

| Mode | Bid p95 | Hokom p95 | Play p95 | Slowest decision |
| --- | ---: | ---: | ---: | ---: |
| Bo 4 | 24.4 ms | 14.1 ms | 14.2 ms | 122.7 ms |
| Bo 6 | 42.6 ms | 18 ms | 24.6 ms | 69.6 ms |
| Old Kout | 22 ms | 10.9 ms | 17.6 ms | 53.1 ms |

## Reproduce

Use Node 22, a full Git clone with the two pinned commits, Chromium and FFmpeg. Set `CHROMIUM_PATH` for a system Chromium or install Playwright Chromium. Cached traces are used only for the ownership comparison. Timing varies by machine.

```sh
npm ci
npm run verify
npm run server:test -- --upgrade
npm run match
node scripts/mobile.mjs
out=docs/evidence/sanad
node scripts/bot-bench.mjs --sanad --mode 4 --start 600 --deals 600 --jobs 3 --out "$out/bo4.json"
node scripts/bot-bench.mjs --sanad --mode 6 --start 1200 --deals 1200 --jobs 3 --out "$out/bo6.json"
node scripts/bot-bench.mjs --sanad --mode old --start 600 --deals 600 --jobs 3 --out "$out/old.json"
node scripts/bot-exits.mjs "$out/exits.json"
node scripts/bot-match.mjs 24 "$out/matches.json"
node scripts/bot-pressure.mjs 600 "$out/pressure.json"
node scripts/bot-bench.mjs --sanad --skip-expert --baseline-only --cache --deals 600 --jobs 3 --out artifacts/sanad/baseline.json
node scripts/bot-reading.mjs --sanad --deals 600 --out "$out/reading.json"
node scripts/ustad-speed.mjs 24 4 > "$out/speed.json"

mkdir -p artifacts/sanad/before
git archive a8c7d09 src index.html public tests package.json vite.config.ts tsconfig.json | tar -x -C artifacts/sanad/before
ln -sfn "$PWD/node_modules" artifacts/sanad/before/node_modules
node_modules/.bin/vite build artifacts/sanad/before
export REEL=compact EVIDENCE="$out"
node_modules/.bin/tsx scripts/sanad.mjs --before
node_modules/.bin/tsx scripts/sanad.mjs
```
