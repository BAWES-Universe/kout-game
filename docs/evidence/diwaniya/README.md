# Diwaniya · release evidence

All three sessions used the production Vite bundle in Chromium. The recordings start on an actual deal after audio unlock and cover bidding, hokom, two tricks and collection. FFmpeg muxes the browser's Web Audio output with the live frames. There is no dubbed music or scripted deck. The small screens use touch emulation on the same Linux machine, so they show layout and interaction without measuring native iOS or Android performance.

| Table | Bidding | First trick | Video with sound |
| --- | --- | --- | --- |
| Bo 4 · English · 1440 × 900 | [Desktop](desktop-bid.png) | [Abdullah takes four spades](desktop-play.png) | [19 s](desktop.mp4) |
| Bo 4 · English · 390 × 844 | [Phone](phone-bid.png) | [Fahad takes the trick with the ace](phone-play.png) | [19 s](phone.mp4) |
| بو ستة · العربية · 390 × 844 | [الطلب](phone-ar-bid.png) | [سالم ياخذ اللمّة بالميكر](phone-ar-play.png) | [25 s](phone-ar.mp4) |

![Arabic six-seat game](phone-ar-play.png)

The [deck proof](deck.png) arranges all 54 faces and the common back in a separate inspection layout. The [capture guide](../../capture.md) explains how to record another hand. [Audio credits](../../audio.md) identify the performers, editing and license check.

## Complete matches

The [Arabic Bo 6 result](phone-ar-result.png) shows the caller’s four tricks against a bid of nine. The other team earns 18 points. The [Old Kout scoreboard](old-scoreboard.png) shows the four-deal history and the verified shuffle receipt. These separate tests use a 31-point target and an accelerated browser clock. The videos above play in real time.

## Checks

- [Local server and two-browser results](server.txt) cover the private view, authoritative actions, reconnects, deadlines and an Arabic touch client joining an English desktop client.
- The shared engine and bot tests run with `npm test`. [Verification](../../rules.md) reproduces a match against its original commitment.
- In the [fixed benchmark](../../../tests/bot-benchmark.ts), Expert scored in 135 of 200 Bo 4 deals and 114 of 200 Bo 6 deals against Standard. Each of 100 shuffles ran with teams swapped. These are bot comparisons. Human skill and player preference still need field testing.
- The browser sessions used practice deals. Network tests used an isolated local SpacetimeDB instance. No production accounts, tokens or invitation links appear in the captures.
