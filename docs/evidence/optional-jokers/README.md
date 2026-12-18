# رفيجك ماكلها؟ خلّ جوكرك

الحكم سبيت. نورة نزلت الإكّة، وعقبها نزلت ثمانية السبيت. ما عندك سبيت؟ تقدر تقطّ سبعة الكلفس وتخلّي الجيكر حق بعدين. وإذا تبي تنزّله، على راحتك.

| Before · one choice | After · five choices | Noura takes the hand |
|---|---|---|
| ![Only the joker is playable](before/ar-phone/bo4.webp) | ![All four clubs and the joker are playable](after/ar-phone/bo4.webp) | ![The ace takes the hand and the joker stays in hand](after/ar-phone/winner.webp) |

## Play the same hand

Both builds resume the same [two seeded deals](../../../tests/optional.ts) with tips enabled. No private player data is used. The videos record the game’s own audio.

- **Bo 4** recreates the reported position. Noura called Bab in spades. Her team leads 3–1 and her A♠ is beating 8♠. You hold K♣, Q♣, 9♣, 7♣ and the red joker. The old build makes you spend the joker. Now you can tap 7♣, let Noura take the hand and keep the joker.
- **Bo 6** uses the black joker with K♣, Q♣, 8♣ and 8♦. The same A♠ and 8♠ are on the table. All five replies are legal. The coach suggests 8♣.
- **Every bot level** saves the joker in both examples. The [multiplayer test](../../../server/smoke.ts) also checks both sides of the rule using fresh hands dealt by a local SpacetimeDB module. The opponent with ordinary Hokom must follow or play a joker. The partner without it can discard freely.

## Before → after

Chromium touch emulation at 390 × 844 and desktop at 1440 × 900. Each link opens a capture from the production build.

| Moment | عربي · جوال | English · phone | عربي · كمبيوتر | English · desktop |
|---|---|---|---|---|
| Bo 4 · video with sound | [قبل](before/ar-phone/reply.mp4) ← [بعد](after/ar-phone/reply.mp4) | [Before](before/en-phone/reply.mp4) → [After](after/en-phone/reply.mp4) | [قبل](before/ar-desktop/reply.mp4) ← [بعد](after/ar-desktop/reply.mp4) | [Before](before/en-desktop/reply.mp4) → [After](after/en-desktop/reply.mp4) |
| Bo 4 · choices | [قبل](before/ar-phone/bo4.webp) ← [بعد](after/ar-phone/bo4.webp) | [Before](before/en-phone/bo4.webp) → [After](after/en-phone/bo4.webp) | [قبل](before/ar-desktop/bo4.webp) ← [بعد](after/ar-desktop/bo4.webp) | [Before](before/en-desktop/bo4.webp) → [After](after/en-desktop/bo4.webp) |
| Bo 4 · reply | [قبل](before/ar-phone/reply.webp) ← [بعد](after/ar-phone/reply.webp) | [Before](before/en-phone/reply.webp) → [After](after/en-phone/reply.webp) | [قبل](before/ar-desktop/reply.webp) ← [بعد](after/ar-desktop/reply.webp) | [Before](before/en-desktop/reply.webp) → [After](after/en-desktop/reply.webp) |
| Bo 4 · winner | [قبل](before/ar-phone/winner.webp) ← [بعد](after/ar-phone/winner.webp) | [Before](before/en-phone/winner.webp) → [After](after/en-phone/winner.webp) | [قبل](before/ar-desktop/winner.webp) ← [بعد](after/ar-desktop/winner.webp) | [Before](before/en-desktop/winner.webp) → [After](after/en-desktop/winner.webp) |
| Bo 6 · choices | [قبل](before/ar-phone/bo6.webp) ← [بعد](after/ar-phone/bo6.webp) | [Before](before/en-phone/bo6.webp) → [After](after/en-phone/bo6.webp) | [قبل](before/ar-desktop/bo6.webp) ← [بعد](after/ar-desktop/bo6.webp) | [Before](before/en-desktop/bo6.webp) → [After](after/en-desktop/bo6.webp) |
| Following suit | [قبل](before/ar-phone/follow.webp) ← [بعد](after/ar-phone/follow.webp) | [Before](before/en-phone/follow.webp) → [After](after/en-phone/follow.webp) | [قبل](before/ar-desktop/follow.webp) ← [بعد](after/ar-desktop/follow.webp) | [Before](before/en-desktop/follow.webp) → [After](after/en-desktop/follow.webp) |
| Joker rules | [قبل](before/ar-phone/rules.webp) ← [بعد](after/ar-phone/rules.webp) | [Before](before/en-phone/rules.webp) → [After](after/en-phone/rules.webp) | [قبل](before/ar-desktop/rules.webp) ← [بعد](after/ar-desktop/rules.webp) | [Before](before/en-desktop/rules.webp) → [After](after/en-desktop/rules.webp) |

## Reproduce

Run from the repository root with Node 22, dependencies, Playwright Chromium and FFmpeg installed. The previous client is built from the integration commit before this change. Both use the previous save format so the new build exercises Continue.

```sh
mkdir -p artifacts/optional/base
git archive fa8120623636a41850e2f0ceda0f6f0f3ca4e38d index.html src public package.json vite.config.ts tsconfig.json | tar -x -C artifacts/optional/base
node_modules/.bin/vite build artifacts/optional/base --outDir ../before
npm run build
export REEL=compact EVIDENCE=artifacts/optional/review
node_modules/.bin/tsx scripts/optional-jokers.mjs --before
node_modules/.bin/tsx scripts/optional-jokers.mjs
```

The capture script checks the legal card count, joker availability, lesson language, played card and winner. The recorder checks audio level and timing. The [mobile controls test](../../../scripts/mobile.mjs) taps the exposed edge of the 7♣ in Chromium and WebKit in CI.
