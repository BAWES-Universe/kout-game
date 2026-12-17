# Kout · كوت

Play Kuwaiti Kout Bo 4, Bo 6 or Old Kout in a browser. The first visit deals a free, untimed practice hand. **Bo 4 ▾** opens the game and house rules menu. **Invite** creates a private server table where friends replace the bots. The menu switches between English and Arabic, including the rules for the current table.

![Kout at the Diwaniya table](docs/evidence/diwaniya/desktop-bid.png)

## Play locally

Use Node 22.12 or newer and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the printed Vite URL. Bid or say **Taf** to pass. If you win the bid, pick **hokom** and lead. Tap a legal card or drag it upwards to play. The top score opens the round history, previous tricks and deal receipt. The speech button sends a preset reaction. Audio unlocks on the first interaction. Start another game to hear the entire deal.

For private games start **a second terminal** in the repository and run the following command. The [server guide](server/README.md) covers CLI installation, security, CI and Maincloud publishing.

```sh
bash server/verify.sh --serve
```

Open an invite in a different browser profile to test another seat. Keep the host and database running. The local database is disposable and the Vite proxy is for development. A production invitation needs a deployed site with an authorized Maincloud database.

## How this release works

- [Rules](src/game/rules.ts) are shared by local play and server reducers. [Conventions and deal verification](docs/rules.md) explain the 36- and 54-card decks, joker openings, forced bids, match endings, Old Kout and the verification download.
- [SpacetimeDB](server/src/index.ts) owns online deals, seats, deadlines, plays, reactions, scores and bots. Its only replicated view contains the sender’s hand. A returning identity takes back the same chair. With no connected players the table pauses and expires after two hours.
- [Bots](src/game/bots.ts) use only a seat’s view. Standard play tracks partners and known winners. Expert samples possible distributions consistent with play and searches the endgame. Run `npx tsx tests/bot-benchmark.ts` to compare teams across 100 deterministic shuffles in both seat orders.
- [The table](src/table.ts) uses tap and keyboard accessible HTML card buttons, Web Animations and a lazy PixiJS 8 particle layer. English and Arabic share physical seating and counterclockwise play. The browser stores preferences, the practice replay and its own identity locally.
- [The deck](docs/cards.md) is original SVG art. The portrait sheet and the two Sadu, brass and walnut table paintings were generated for this release with OpenAI ImageGen. The Kuwait Towers seal and suit mark are original SVGs. Lucide supplies interface icons. The production build includes library and font licenses in `credits.md`.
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
```

The [capture guide](docs/capture.md) includes FFmpeg setup and system Chromium support. [Diwaniya evidence](docs/evidence/diwaniya/) contains actual browser captures with sound, the deck proof and verification notes. CI checks a fresh build, private SQL and WebSocket access, a six-identity server exercise, two browsers at one table, three complete matches with replay downloads and three audiovisual runs.

## Review and deployment

Work on `astra/<release>` and open a PR into `feat/integration`. Wait for green CI and owner review. Merge with a merge commit. Never force-push or push to `main` directly.

After review, follow the [Maincloud instructions](server/README.md), enable **Settings → Pages → GitHub Actions**, allow the reviewed branch in the `github-pages` environment and run **Publish reviewed client** with the published database name. Only the client’s `dist/` is uploaded. Publishing never runs on a pull request.

[Research, rules sources and stack rationale](docs/research.md)
