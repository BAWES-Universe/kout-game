# يخيس · Bawan-only joker openings

**خاس الجيكر!** On the last hand, red lands with a low snap and a stamp. Black follows it and dies too. The ten of hearts sets the suit. Danah takes the hand with the queen of hearts. The same cards in the old build let red win because the four top Hokom cards were already out.

| Arabic phone | English phone |
| --- | --- |
| ![The first joker dies](after/ar-phone/red.webp) | ![Both jokers die](after/en-phone/both.webp) |

## Compare the builds

The videos include the live stereo game mix. The phone captures use Chromium emulation at 390 × 844. Desktop stills are 1440 × 900.

| Screen | Bo 6 final hand with sound | Bo 4 opening on 8 | How to play | Room settings |
| --- | --- | --- | --- | --- |
| Arabic phone | [Before](before/ar-phone/last-hand.mp4) · [After](after/ar-phone/last-hand.mp4) | [Before](before/ar-phone/eight.webp) · [After](after/ar-phone/eight.webp) · [Blocked](after/ar-phone/blocked.webp) | [Before](before/ar-phone/rules.webp) · [After](after/ar-phone/rules.webp) | [Before](before/ar-phone/settings.webp) · [After](after/ar-phone/settings.webp) |
| English phone | [Before](before/en-phone/last-hand.mp4) · [After](after/en-phone/last-hand.mp4) | [Before](before/en-phone/eight.webp) · [After](after/en-phone/eight.webp) · [Blocked](after/en-phone/blocked.webp) | [Before](before/en-phone/rules.webp) · [After](after/en-phone/rules.webp) | [Before](before/en-phone/settings.webp) · [After](after/en-phone/settings.webp) |
| Arabic desktop | [Before](before/ar-desktop/last-hand.mp4) · [After](after/ar-desktop/last-hand.mp4) | [Before](before/ar-desktop/eight.webp) · [After](after/ar-desktop/eight.webp) · [Blocked](after/ar-desktop/blocked.webp) | [Before](before/ar-desktop/rules.webp) · [After](after/ar-desktop/rules.webp) | [Before](before/ar-desktop/settings.webp) · [After](after/ar-desktop/settings.webp) |
| English desktop | [Before](before/en-desktop/last-hand.mp4) · [After](after/en-desktop/last-hand.mp4) | [Before](before/en-desktop/eight.webp) · [After](after/en-desktop/eight.webp) · [Blocked](after/en-desktop/blocked.webp) | [Before](before/en-desktop/rules.webp) · [After](after/en-desktop/rules.webp) | [Before](before/en-desktop/settings.webp) · [After](after/en-desktop/settings.webp) |

## What to check

- **Bo 4** uses seed `yk-18`. With both jokers in hand on 8, both are dimmed. Selecting red explains who may open. Bawan still allows either card.
- **Bo 6** uses seed `yk-495`. Watch the [warning](after/ar-phone/last-card.webp), [first stamp](after/ar-phone/red.webp), [second stamp](after/ar-phone/both.webp) and [winning queen](after/ar-phone/winner.webp). Both builds start from the same sequence of legal plays at 4–4. Each uses its own original commitment.
- The [bot tests](../../../tests/yikhees.test.ts) play through four late decisions from shuffled deals. All three difficulty levels can win the last two hands in those positions by taking the eighth with a joker. Playing the ordinary card first leaves the joker dead on the ninth. Two further positions show when to keep the black joker. If one more win closes the deal and the Hokom ace is still out, the bots play a winning side ace and save the black joker for a reply.
- The [multiplayer checks](../../../server/smoke.ts) compare each private client view to local play on a disposable SpacetimeDB instance. They exercise an older client asking for the previous rule, rejected moves at eight, a live Bawan opening and a forced last joker in each mode.

## Reproduce

Use Node 22, FFmpeg and a checkout with the integration history. The recorder writes under `artifacts/yikhees/review` unless you set `EVIDENCE`.

```sh
npm ci
npx playwright install chromium webkit
npm run verify
npm run server:test -- --upgrade
node scripts/mobile.mjs
npm run match
mkdir -p artifacts/yikhees/base
git archive 549fcc1 index.html public src vite.config.ts package.json tsconfig.json | tar -x -C artifacts/yikhees/base
node_modules/.bin/vite build artifacts/yikhees/base --outDir ../before
REEL=compact npx tsx scripts/yikhees.mjs --before
REEL=compact npx tsx scripts/yikhees.mjs
```
