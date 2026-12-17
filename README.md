# Kout · كوت

**حيّاك بديوانية كوت.** اختار بو أربعة أو بو ستة والعب الحين. تبي تتعلّم؟ اضغط **علّمني**. تبي تعزم ربعك؟ افتح طاولة ودز لهم الرابط أو خلّهم يصوّرون الرمز. اختاروا أماكنكم قبل لا تبلّشون.

**Danah** opens on Kuwait Bay in Arabic. **English** switches the whole experience from the title screen, invitation or waiting room. The table menu also has a language switch. Danah opens in Arabic even if Diwaniya saved a browser locale, then remembers your choice. Pick Bo 4 or Bo 6, tap **Play now**, choose your name and portrait and play a free practice hand. Leave first-hand tips on for a suggested call, suit and card. You can dismiss them at any time. **Learn to play** brings them back. The sliders open Old Kout, difficulty and house rules.

![Danah · كوت](docs/evidence/danah/after/ar-desktop/home.webp)

- **Friends** opens one private table. Send a link, scan the QR or type the five-character code. Tap a bot to move to that seat, or tap a friend to offer a swap. When the host starts, bots fill the remaining seats. Teams stay locked until the match ends. Return with the same browser to reclaim your seat.
- **Ranked** starts or resumes a fixed Bo 4 challenge to 31 against Expert bots. Win any of the first five challenge deals started each Kuwait day to score ten points apiece.
- **Rankings** compares lifetime, weekly and friends’ points. Tap your portrait to see your record, crew title and badges or share a player card. [Progression and privacy](docs/progression.md) explain what earns credit. The anonymous browser identity is the key to your online record. Clearing it loses access.
- **Practice** is local and does not require a database. Online progression requires a live server. No coins, entry fees, ads or sign-up.

[Watch with sound](docs/evidence/danah/README.md) · [Compare every screen](docs/evidence/danah/gallery.md) · [Release 1](docs/evidence/diwaniya/)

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
- [SpacetimeDB](server/src/index.ts) owns online deals, seats, deadlines, plays, reactions, scores and bots. Its only replicated view contains the sender’s hand. A returning identity takes back the same chair. With no connected players the table pauses and expires after two hours.
- [Bots](src/game/bots.ts) use only a seat’s view. Standard play tracks partners and known winners. Expert samples possible distributions consistent with play and searches the endgame. Run `npx tsx tests/bot-benchmark.ts` to compare teams across 100 deterministic shuffles in both seat orders.
- [The table](src/table.ts) uses tap and keyboard accessible HTML card buttons, Web Animations and a lazy PixiJS 8 particle layer. English and Arabic share physical seating and counterclockwise play. The browser stores preferences, the practice replay and its own identity locally.
- [The deck](docs/cards.md) is original SVG art. OpenAI ImageGen supplied the portrait sheet, table paintings, new Kuwait Bay sunset and two title wordmarks. The card faces, falcon jokers, deck back, achievement medals and illustrated ceremony badges are original vectors. The Kuwait Towers seal and suit mark are original SVGs. Lucide supplies interface icons. The production build includes library and font licenses in `credits.md`.
- [Audio](docs/audio.md) includes original music, room ambience, card sounds and two synthetic Kuwaiti speakers generated with ElevenLabs. Check the recording rights described there before commercial distribution.

## Check a release

```sh
npm run verify
npm run server:test
npx playwright install --with-deps chromium
npm run visual
npm run match
# In another terminal start the local database with --serve, then run
npm run rooms
npm run seating
npm run career
```

The [capture guide](docs/capture.md) includes FFmpeg setup and system Chromium support. CI checks a fresh build, private SQL and WebSocket access, six separate server identities, seating and QR codes, ranked rewards, complete matches with replay downloads, and eight audiovisual runs.

## Review and deployment

Work on `astra/<release>` and open a PR into `feat/integration`. Wait for green CI and owner review. Merge with a merge commit. Never force-push or push to `main` directly.

Coordinate the [server and client upgrade](server/README.md#upgrade-and-recovery) in one window. Publish the module first and refresh older tabs after updating Pages. Preserve the database name, stored accounts and deal key. For a first deployment follow the [Maincloud instructions](server/README.md), enable **Settings → Pages → GitHub Actions**, allow the reviewed branch in the `github-pages` environment and run **Publish reviewed client** with the published database name. Only the client’s `dist/` is uploaded. Publishing never runs on a pull request.

[Research, rules sources and stack rationale](docs/research.md)
