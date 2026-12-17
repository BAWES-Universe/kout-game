# حمام! · Hamam

The opening score stays at 0–0 and the same dealer keeps the deck. Turn the sound on for the Arabic call and the cards sliding back together. English uses just the music and paper sounds. Reduced motion keeps the bird, message and face-down fan still.

| Screen | Bo 4 video | Bo 6 video | Announcement | How to play |
| --- | --- | --- | --- | --- |
| Arabic phone | [Before](before/ar-phone/bo4.mp4) · [After](after/ar-phone/bo4.mp4) | [Before](before/ar-phone/bo6.mp4) · [After](after/ar-phone/bo6.mp4) | [Bo 4](after/ar-phone/bo4-hamam.webp) · [Bo 6](after/ar-phone/bo6-hamam.webp) | [Before](before/ar-phone/rules.webp) · [After](after/ar-phone/rules.webp) |
| English phone | [Before](before/en-phone/bo4.mp4) · [After](after/en-phone/bo4.mp4) | [Before](before/en-phone/bo6.mp4) · [After](after/en-phone/bo6.mp4) | [Bo 4](after/en-phone/bo4-hamam.webp) · [Bo 6](after/en-phone/bo6-hamam.webp) | [Before](before/en-phone/rules.webp) · [After](after/en-phone/rules.webp) |
| Arabic desktop | [Before](before/ar-desktop/bo4.mp4) · [After](after/ar-desktop/bo4.mp4) | [Before](before/ar-desktop/bo6.mp4) · [After](after/ar-desktop/bo6.mp4) | [Bo 4](after/ar-desktop/bo4-hamam.webp) · [Bo 6](after/ar-desktop/bo6-hamam.webp) | [Before](before/ar-desktop/rules.webp) · [After](after/ar-desktop/rules.webp) |
| English desktop | [Before](before/en-desktop/bo4.mp4) · [After](after/en-desktop/bo4.mp4) | [Before](before/en-desktop/bo6.mp4) · [After](after/en-desktop/bo6.mp4) | [Bo 4](after/en-desktop/bo4-hamam.webp) · [Bo 6](after/en-desktop/bo6-hamam.webp) | [Before](before/en-desktop/rules.webp) · [After](after/en-desktop/rules.webp) |

| Your hand · بو أربعة | Two redraws · Bo 6 |
| --- | --- |
| ![Arabic Hamam](after/ar-phone/bo4-hamam.webp) | ![English double Hamam](after/en-phone/bo6-hamam.webp) |

## What changed

- In [Bo 4 before](before/ar-phone/bo4.webp) you could bid on nine numbers. In [Bo 4 after](after/ar-phone/bo4.webp) you get a valid new hand before the first call.
- In [Bo 6 before](before/en-desktop/bo6.webp) your own hand was playable, but another seat had only numbers. The next shuffle has a second all-number hand at a different seat. [Bo 6 after](after/en-desktop/bo6.webp) shows the third shuffle with the original dealer. We group consecutive voids into one 2.45-second announcement with a count.
- The six-client SpacetimeDB test starts a real sealed Bo 6 lobby on loopback. It checks the projection for every player, rejects an early bid, re-enters the opening seat and compares the released cards against the shared engine. The first bid still has its full clock. No production account or test seed override is involved.

## Reproduce

Use Node 22, FFmpeg and a checkout containing both `8a14411` (comparison build) and `f70028e` (upgrade rehearsal). The [server test](../../../server/README.md) fetches its pinned CLI on Linux x86-64. Elsewhere install SpacetimeDB 2.18.0 on `PATH` first.

The [recorder](../../../scripts/hamam.mjs) opens Play now in production builds with the same local random bytes on both sides. The solo seeds are hexadecimal `1f54` and `cd` padded on the left to 64 characters with zeroes. The script checks the language, absence of cards and controls during Hamam, accepted cards, sound and timing. MP4s include the browser’s stereo mix. Stills are at 390 × 844 and 1440 × 900. Phone captures use Chromium emulation. The separate mobile suite covers reduced motion in Chromium and WebKit.

```sh
npm ci
npx playwright install chromium webkit
npm run verify
npm run server:test -- --upgrade
node scripts/mobile.mjs
npm run match
mkdir -p artifacts/hamam/base
git archive 8a14411 index.html public src vite.config.ts package.json tsconfig.json | tar -x -C artifacts/hamam/base
node_modules/.bin/vite build artifacts/hamam/base --outDir ../before
REEL=compact npx tsx scripts/hamam.mjs --before
REEL=compact npx tsx scripts/hamam.mjs
```

Captures default to `artifacts/hamam/review`. Set `EVIDENCE=docs/evidence/hamam` to refresh the gallery.
