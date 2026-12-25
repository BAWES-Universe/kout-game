# Kout · كوت

**حيّاك بديوانية كوت.** اختار بو أربعة أو بو ستة والعب الحين. تبي تتعلّم؟ اضغط **علّمني**. تبي تعزم ربعك؟ افتح طاولة ودز لهم الرابط أو خلّهم يصوّرون الرمز. اختاروا أماكنكم قبل لا تبلّشون.

**Qaffal · القفّال** opens on Kuwait Bay in Arabic. **English** switches the whole experience from the title screen, invitation or waiting room. The table menu also has a language switch. The game opens in Arabic even if Diwaniya saved a browser locale, then remembers your choice. Pick Bo 4 or Bo 6, tap **Play now**, choose your name and portrait and play a free practice hand. Leave first-hand tips on for a suggested call, suit and card. You can dismiss them at any time. **Learn to play** brings them back. The sliders open Old Kout, difficulty and house rules.

![Kout · كوت](docs/evidence/qaffal/after/ar-desktop/kout.webp)

**القفّال** is the day the pearl fleet comes home. The Towers light up for Kout, a shaheen flies for Bawan and a lantern stays on for the next game. On the score screen, replay the finish or send a souvenir. The image and QR lead to the game without sharing the room code.

- **Friends** opens one private table. Send a link, scan the QR or type the five-character code. Tap a bot to move to that seat, or tap a friend to offer a swap. When the host starts, bots fill the remaining seats. Teams stay locked until the match ends. Return with the same browser to reclaim your seat.
- **Ranked** starts or resumes a fixed Bo 4 challenge to 31 against Expert bots. Win any of the first five challenge deals started each Kuwait day to score ten points apiece.
- **Rankings** compares lifetime, weekly and friends’ points. Tap your portrait to see your record, crew title and badges or share a player card. [Progression and privacy](docs/progression.md) explain what earns credit. The anonymous browser identity is the key to your online record. Clearing it loses access.
- **Practice** is local and does not require a database. Online progression requires a live server. No coins, entry fees, ads or sign-up.

[Watch with sound](docs/evidence/qaffal/README.md) · [Compare every screen](docs/evidence/qaffal/gallery.html) · [Danah](docs/evidence/danah/) · [Release 1](docs/evidence/diwaniya/)

## Play locally

Use Node 22.12 or newer and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the printed Vite URL. Call how many hands your team can take or pass. The highest caller picks trump and leads. Tap a legal card or drag it upwards to play. The top score shows what each team needs and what it can earn. Tap it for past deals, hands taken and the receipt. The deal ends as soon as either side settles the call. Make a regular five to earn five points. Lose it and the other side gets ten. The speech button sends a preset reaction. Audio unlocks on the first interaction. Arabic includes Kuwaiti calls. In English you can enable them in Settings.

For private games, rankings and profiles start **a second terminal** in the repository and run the following command. The [server guide](server/README.md) covers CLI installation, security, CI and Maincloud publishing.

```sh
bash server/verify.sh --serve
```

Open an invite in a different browser profile to test another seat. Keep the host and database running. The local database is disposable and the Vite proxy is for development. A production invitation needs a deployed site with an authorized Maincloud database.

## How this release works

- [Rules](src/game/rules.ts) are shared by local play and server reducers. [Conventions and deal verification](docs/rules.md) explain the 36- and 54-card decks, joker openings, forced bids, match endings, Old Kout and the verification download.
- [SpacetimeDB](server/src/index.ts) owns online deals, seats, deadlines, plays, reactions, scores and bots. Its only replicated view contains the sender’s hand. A returning identity takes back the same chair. When everyone leaves, the server holds waiting rooms for five minutes and started games for two hours. Six failed joins in a rolling minute pause new invites for that anonymous identity. Seat recovery remains available.
- [Expert bots](src/game/bots.ts) are the default in new solo and private games, and also play ranked. Easy and Regular remain available. Each bot reads only its own hand and the public table. It [estimates unseen cards](src/game/inference.ts), [weighs the bid and score](src/game/auction.ts) and tests candidate plays against the same possible deals. Solo prepares Expert moves in a worker during the usual pause. The server uses the same policy. See [Sanad’s comparisons with Ustad, Bab experiments and replay clips](docs/evidence/sanad/README.md) or the [original Ustad results](docs/evidence/ustad/README.md).
- [The table](src/table.ts) uses tap and keyboard accessible HTML card buttons, Web Animations and a lazy PixiJS 8 particle layer. English and Arabic share physical seating and counterclockwise play. The browser stores preferences, the practice replay and its own identity locally.
- [The deck](docs/cards.md) is original SVG art. OpenAI ImageGen supplied the portrait sheet, table paintings, Kuwait Bay sunset, two title wordmarks and four Qaffal backdrops. The card faces, falcon jokers, deck back, achievement medals and illustrated ceremony badges are original vectors. The Kuwait Towers seal and suit mark are original SVGs. Lucide supplies interface icons. The production build includes library and font licenses in `credits.md`.
- [Audio](docs/audio.md) includes original music, room ambience, card sounds and two synthetic Kuwaiti speakers generated with ElevenLabs. Check the recording rights described there before commercial distribution.

## Check a release

```sh
npm run verify
npm run server:test -- --upgrade
npx playwright install --with-deps chromium webkit
node scripts/mobile.mjs
npm run visual
npm run match
# In another terminal start the local database with --serve, then run
npm run rooms
npm run seating
npm run career
```

The [capture guide](docs/capture.md) includes FFmpeg setup and system Chromium support. CI checks a fresh build, private SQL and WebSocket access, six separate server identities, seating and QR codes, ranked rewards, complete matches with replay downloads, a populated upgrade and rejected downgrade, a mobile smoke test on both browser engines, and thirteen audiovisual runs.

## Review and deployment

Work on `astra/<release>` and open a PR into `feat/integration`. Wait for green CI and owner review. Merge with a merge commit. Never force-push or push to `main` directly.

[Ship Kout](.github/workflows/pages.yml) runs automatically on integration. It runs the same [verification jobs](.github/workflows/verify.yml) on the merged commit, checks the Maincloud plan, updates the existing database, then builds the website and releases it to [kout.bawes.net](https://kout.bawes.net/). Pull requests run verification only.

Follow [Maincloud delivery](server/shipping.md) to configure the publisher token once. The first automatic upgrade requires the Danah schema or the identical Qaffal schema. In an emergency use **Actions → Ship Kout → Run workflow → feat/integration**. The same checks apply.

[Research, rules sources and stack rationale](docs/research.md)
