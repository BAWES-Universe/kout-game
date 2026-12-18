# اللمّة · Lamma

**رفيجك ماكلها؟ وفّر الجيكر. ما تقدر تاكلها؟ نزّل الصغير وخلّ الإكّة.**

The bot has the same cards in both versions. Each pair starts with a saved legal deal just before the bot acts. Watch the fourth card in Bo 4. In Bo 6 watch the fourth card for the black joker example and the sixth card for the ace.

| Table | In front | Qaffal | Lamma |
| --- | --- | --- | --- |
| Bo 4 · Easy | Partner’s black joker | Red joker | 8♠ |
| Bo 4 · Expert | Opponent’s red joker | A♣ | 6♣ |
| Bo 6 · Expert | Partner’s black joker | Red joker | J♣ |
| Bo 6 · Easy | Opponent’s red joker | A♦ | 2♦ |

At the time of these captures, a live joker opening could force the other joker. [Optional joker replies](../optional-jokers/README.md) supersede that behavior. You can now discard when out of the Hokom suit. The Hokom ace still beats black and loses to red.

## Paired recordings

In each cell the first clip is [Qaffal](https://github.com/BAWES-Universe/kout-game/commit/4dec3466b9cac45bb45054eceeef5697d3d393e6). The second includes the fix.

| Bot’s reply | عربي · تلفون | English phone | عربي · كمبيوتر | English desktop |
| --- | --- | --- | --- | --- |
| Bo 4 · Easy | [Red joker](before/ar-phone/partner.mp4) → [8♠](after/ar-phone/partner.mp4) | [Red joker](before/en-phone/partner.mp4) → [8♠](after/en-phone/partner.mp4) | [Red joker](before/ar-desktop/partner.mp4) → [8♠](after/ar-desktop/partner.mp4) | [Red joker](before/en-desktop/partner.mp4) → [8♠](after/en-desktop/partner.mp4) |
| Bo 4 · Expert | [A♣](before/ar-phone/ace.mp4) → [6♣](after/ar-phone/ace.mp4) | [A♣](before/en-phone/ace.mp4) → [6♣](after/en-phone/ace.mp4) | [A♣](before/ar-desktop/ace.mp4) → [6♣](after/ar-desktop/ace.mp4) | [A♣](before/en-desktop/ace.mp4) → [6♣](after/en-desktop/ace.mp4) |
| Bo 6 · Expert | [Red joker](before/ar-phone/partnerSix.mp4) → [J♣](after/ar-phone/partnerSix.mp4) | [Red joker](before/en-phone/partnerSix.mp4) → [J♣](after/en-phone/partnerSix.mp4) | [Red joker](before/ar-desktop/partnerSix.mp4) → [J♣](after/ar-desktop/partnerSix.mp4) | [Red joker](before/en-desktop/partnerSix.mp4) → [J♣](after/en-desktop/partnerSix.mp4) |
| Bo 6 · Easy | [A♦](before/ar-phone/aceSix.mp4) → [2♦](after/ar-phone/aceSix.mp4) | [A♦](before/en-phone/aceSix.mp4) → [2♦](after/en-phone/aceSix.mp4) | [A♦](before/ar-desktop/aceSix.mp4) → [2♦](after/ar-desktop/aceSix.mp4) | [A♦](before/en-desktop/aceSix.mp4) → [2♦](after/en-desktop/aceSix.mp4) |

## Still frames

[ar-phone before](before/ar-phone/) · [ar-phone after](after/ar-phone/)

[en-phone before](before/en-phone/) · [en-phone after](after/en-phone/)

[ar-desktop before](before/ar-desktop/) · [ar-desktop after](after/ar-desktop/)

[en-desktop before](before/en-desktop/) · [en-desktop after](after/en-desktop/)

| Before | After |
| --- | --- |
| ![A second joker](before/ar-phone/partner.webp) | ![Black stays on top](after/ar-phone/partner.webp) |
| ![The ace goes under red](before/en-phone/ace.webp) | ![The six goes under red](after/en-phone/ace.webp) |

## Reproduce

Use Node 22 and FFmpeg. Start with a clean checkout of this branch. The following commands compile the baseline in an isolated directory using the same dependencies. The recorder checks the cards in play, audio and language on both builds. The [cases](../../../tests/lamma.ts) replay the opening bids and plays through the rules engine. [Tests](../../../tests/lamma.test.ts) run the decisions on all three difficulties.

```sh
npm ci
npx playwright install chromium
npm run verify
mkdir -p artifacts/lamma/qaffal
git archive 4dec346 index.html public src vite.config.ts package.json tsconfig.json | tar -x -C artifacts/lamma/qaffal
node_modules/.bin/vite build artifacts/lamma/qaffal --outDir ../before
REEL=compact npx tsx scripts/lamma.mjs --before
REEL=compact npx tsx scripts/lamma.mjs
```

Captures go to `artifacts/lamma/review`. Set `CHROMIUM_PATH` for a system Chromium installation. Phone layouts are emulated. No online accounts or live games are used.
