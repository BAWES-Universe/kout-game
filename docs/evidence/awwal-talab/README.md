# أول طلب · First call

التوزيع على الفريق المتأخّر، وأول طلب حق الفريق المتقدّم. تعادلتوا؟ نفس الموزّع يكمّل.

The result names the next dealer and first caller under their teams. Follow those names into the next deal. The dealer has a brass marker and the first caller has a lit portrait. These are Chromium captures of the production builds at 390 × 844 with touch and 1440 × 900 on desktop.

## Watch the change

Each pair starts with the same first deal and actions on both builds. Seats are numbered counterclockwise from the local player at 0.

| Table | What happened | Previous dealer → first caller on deal two | New dealer → first caller on deal two |
| --- | --- | --- | --- |
| Bo 4 | Seat 3 deals. Their Bawan breaks and they trail 0–18. | 0 → 1 | **3 → 0** |
| Bo 6 | Seat 4 deals. Their team breaks the other side’s Bawan and leads 18–0. | 5 → 0 | **5 → 0** |
| Old Kout | Seat 3 deals. Everyone passes and the score stays level. | 0 → 1 | **3 → 0** |

| View | Bo 4 | Bo 6 | Old Kout | Calls and dealing |
| --- | --- | --- | --- | --- |
| العربية · هاتف · before | [Result](before/ar-phone/bo4-result.webp) · [Table](before/ar-phone/bo4-table.webp) · [Video](before/ar-phone/bo4.mp4) | [Result](before/ar-phone/bo6-result.webp) · [Table](before/ar-phone/bo6-table.webp) · [Video](before/ar-phone/bo6.mp4) | [Result](before/ar-phone/old-result.webp) · [Table](before/ar-phone/old-table.webp) · [Video](before/ar-phone/old.mp4) | [Calls](before/ar-phone/bids.webp) |
| العربية · هاتف · after | [Result](after/ar-phone/bo4-result.webp) · [Table](after/ar-phone/bo4-table.webp) · [Video](after/ar-phone/bo4.mp4) | [Result](after/ar-phone/bo6-result.webp) · [Table](after/ar-phone/bo6-table.webp) · [Video](after/ar-phone/bo6.mp4) | [Result](after/ar-phone/old-result.webp) · [Table](after/ar-phone/old-table.webp) · [Video](after/ar-phone/old.mp4) | [Calls](after/ar-phone/bids.webp) · [Dealer](after/ar-phone/dealer.webp) |
| العربية · كمبيوتر · before | [Result](before/ar-desktop/bo4-result.webp) · [Table](before/ar-desktop/bo4-table.webp) · [Video](before/ar-desktop/bo4.mp4) | [Result](before/ar-desktop/bo6-result.webp) · [Table](before/ar-desktop/bo6-table.webp) · [Video](before/ar-desktop/bo6.mp4) | [Result](before/ar-desktop/old-result.webp) · [Table](before/ar-desktop/old-table.webp) · [Video](before/ar-desktop/old.mp4) | [Calls](before/ar-desktop/bids.webp) |
| العربية · كمبيوتر · after | [Result](after/ar-desktop/bo4-result.webp) · [Table](after/ar-desktop/bo4-table.webp) · [Video](after/ar-desktop/bo4.mp4) | [Result](after/ar-desktop/bo6-result.webp) · [Table](after/ar-desktop/bo6-table.webp) · [Video](after/ar-desktop/bo6.mp4) | [Result](after/ar-desktop/old-result.webp) · [Table](after/ar-desktop/old-table.webp) · [Video](after/ar-desktop/old.mp4) | [Calls](after/ar-desktop/bids.webp) · [Dealer](after/ar-desktop/dealer.webp) |
| English · phone · before | [Result](before/en-phone/bo4-result.webp) · [Table](before/en-phone/bo4-table.webp) · [Video](before/en-phone/bo4.mp4) | [Result](before/en-phone/bo6-result.webp) · [Table](before/en-phone/bo6-table.webp) · [Video](before/en-phone/bo6.mp4) | [Result](before/en-phone/old-result.webp) · [Table](before/en-phone/old-table.webp) · [Video](before/en-phone/old.mp4) | [Calls](before/en-phone/bids.webp) |
| English · phone · after | [Result](after/en-phone/bo4-result.webp) · [Table](after/en-phone/bo4-table.webp) · [Video](after/en-phone/bo4.mp4) | [Result](after/en-phone/bo6-result.webp) · [Table](after/en-phone/bo6-table.webp) · [Video](after/en-phone/bo6.mp4) | [Result](after/en-phone/old-result.webp) · [Table](after/en-phone/old-table.webp) · [Video](after/en-phone/old.mp4) | [Calls](after/en-phone/bids.webp) · [Dealer](after/en-phone/dealer.webp) |
| English · desktop · before | [Result](before/en-desktop/bo4-result.webp) · [Table](before/en-desktop/bo4-table.webp) · [Video](before/en-desktop/bo4.mp4) | [Result](before/en-desktop/bo6-result.webp) · [Table](before/en-desktop/bo6-table.webp) · [Video](before/en-desktop/bo6.mp4) | [Result](before/en-desktop/old-result.webp) · [Table](before/en-desktop/old-table.webp) · [Video](before/en-desktop/old.mp4) | [Calls](before/en-desktop/bids.webp) |
| English · desktop · after | [Result](after/en-desktop/bo4-result.webp) · [Table](after/en-desktop/bo4-table.webp) · [Video](after/en-desktop/bo4.mp4) | [Result](after/en-desktop/bo6-result.webp) · [Table](after/en-desktop/bo6-table.webp) · [Video](after/en-desktop/bo6.mp4) | [Result](after/en-desktop/old-result.webp) · [Table](after/en-desktop/old-table.webp) · [Video](after/en-desktop/old.mp4) | [Calls](after/en-desktop/bids.webp) · [Dealer](after/en-desktop/dealer.webp) |

## Reproduce

The baseline is the integration merge of the optional joker fix. The capture script restores each build’s own committed game, presses Next deal, and checks the dealer and active seat. The updated build also checks both result labels, the first-call prompt and the guide. Use Node 22, Playwright Chromium and FFmpeg.

```sh
npm ci
mkdir -p artifacts/talab/base
git archive 54ef2db34bfc1af1bbc9d045eed4efa243589b4d index.html src public package.json vite.config.ts tsconfig.json | tar -x -C artifacts/talab/base
npx vite build artifacts/talab/base --outDir ../before
npm run build
REEL=compact npx tsx scripts/awwal-talab.mjs --before
REEL=compact npx tsx scripts/awwal-talab.mjs
```

New captures go to `artifacts/talab/review`. Run `npm run verify` for full five-deal sequences with ties, lead changes, redraws, archived receipts and solo resume. Run `npm run server:test -- --upgrade` for synchronized private views on the disposable SpacetimeDB server and the in-place upgrade test.
