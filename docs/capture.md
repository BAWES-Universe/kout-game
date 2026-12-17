# Capturing Qaffal

Use Node 22+, Chromium, WebKit and FFmpeg with MJPEG, libx264, Opus and AAC. The Ubuntu FFmpeg package includes these codecs. Build with local defaults so disposable players connect only to the loopback database. Leave `VITE_STDB_URI` and `VITE_STDB_DB` unset.

```sh
sudo apt-get update
sudo apt-get install -y ffmpeg
npm ci
npx playwright install --with-deps chromium webkit
npm run build
node scripts/mobile.mjs
npm run visual
```

To run just Chromium with an existing installation, set `CHROMIUM_PATH=/usr/bin/chromium`. Unset it for the two-engine mobile check.

## Watch a single moment

```sh
ONLY=phone-ar,kout npm run visual
LANES=ar-phone,en-phone ONLY=comeback npm run visual
```

The normal CI run records four openings and nine endings in `artifacts/visual`. Select clips with `ONLY`. Use `LANES` for endings in specific layouts. Each requested layout gets its own folder. In addition to the MP4s, CI keeps title, call and play PNGs for each opening and downloads the Kout and Bawan share cards.

| Clip | In the game | Default capture |
| --- | --- | --- |
| `desktop` | English Bo 6 | 1440 × 900 |
| `desktop-ar` | Arabic Bo 4 | 1440 × 900 |
| `phone` | English Bo 4 | 390 × 844 |
| `phone-ar` | Arabic Bo 6 | 390 × 844 |
| `five` | We make Bab and earn 5 | Arabic phone |
| `double` | They break Bab and earn 10 | English phone |
| `big` | Our king of clubs brings home eight | English phone |
| `break` | Our eight costs us 16 | Arabic phone |
| `win` | We reach 31 | English desktop |
| `loss` | They reach 36 in a game to 31 | Arabic phone |
| `comeback` | From 33 behind to winning 104–73 | Arabic desktop |
| `kout` | Kout at 51–0 | English desktop |
| `bawan` | Bawan wins on the first deal | Arabic phone |

The openings start with fresh browser profiles. The Arabic players keep their tips on. The English players switch languages and turn tips off. Every opening uses a fresh deal. For the endings, [positions.mjs](../scripts/positions.mjs) saves a seed, options, commitment and sequence of legal actions. The client reconstructs the cards and scores, then Playwright taps or clicks the deciding card. The script checks the winning hand, the result, and the points for made and broken calls.

The recording uses Chromium screencast frames and the game's Web Audio mix after a real gesture. FFmpeg aligns both streams to the browser clock. The capture checks for missing images, page exceptions, HTTP errors, inaccessible cards, silent audio and excessive drift. A separate, unrecorded check simulates the OS share sheet and verifies the file, URL and active user gesture. It then replays the scene and confirms the score and saved deal stay unchanged. Nothing is sent.

## Record the release

Run each command from the repository root after building. Keep other CPU-intensive tasks away from real-time capture. This makes four opening films and nine deciding plays in each of the four layouts. The compact setting keeps phone movies at 390 × 844, encodes desktop movies at 1152 × 720 from a 1440 × 900 viewport, and leaves the stills to the gallery. The encoder outputs 30 frames per second and repeats frames during idle periods or slow renders.

```sh
REEL=compact EVIDENCE=docs/evidence/qaffal/watch \
  ONLY=phone,desktop,phone-ar,desktop-ar npm run visual
REEL=compact EVIDENCE=docs/evidence/qaffal/watch \
  LANES=ar-phone,en-phone,ar-desktop,en-desktop npm run visual
```

## Capture the gallery and share cards

Start [the disposable SpacetimeDB server](../server/README.md) in its own terminal. Wait for the ready message and leave it running until the gallery and seating checks finish.

```sh
bash server/verify.sh --serve
```

In a second terminal, run the following commands. `GALLERY_DB` defaults to `http://127.0.0.1:3137`. Use a fresh database for each full run to avoid duplicate entries in the standings.

```sh
CARD_PROOFS=webp EVIDENCE=docs/evidence/qaffal npx tsx scripts/gallery.mjs
EVIDENCE=docs/evidence/qaffal npm run seating
```

The [gallery](../scripts/gallery.mjs) saves full-viewport WebP stills under `after/<lane>`, with reduced motion for comparisons. The [seating check](../scripts/seating.mjs) adds the invitation QR, seat exchange and locked table. Filter the gallery using `LANES` or `ONLY=welcome,panels,details,play,five,results,friends,career`. Individual result names also work, including `pass`, `made` and `missed`.

- A `-hand.webp` still shows the deciding play. A `-share.webp` still shows the in-game preview. [The QR check](../scripts/share-evidence.mjs) decodes the downloaded PNG and compares the destination with the app's home URL, excluding the room code. Codes in local captures point to that temporary server.
- `CARD_PROOFS=webp` saves a lighter `-card.webp` copy at the original dimensions for the release gallery. Omit that setting to retain the original `-card.png` files.
- [Eight disposable players](../scripts/gallery-players.mjs) use the same joins and legal moves as online players. Each group plays private games until a team earns Seib. They play ranked deals against the server bots, then reconnect to the earlier private game for the promotion and rank card. This step can take several minutes.

The comparison uses [Danah's existing captures](evidence/danah/after) where possible. Recreate the extra Danah baselines for eight made, eight broken, the comeback and everyone calling Taf from an archive of the merge. This uses the installed dependencies from the repository root.

```sh
mkdir -p artifacts
archive=$(mktemp -d artifacts/danah.XXXXXXXX)
git archive f70028e src public index.html package.json tsconfig.json vite.config.ts | tar -xf - -C "$archive"
npx vite build "$archive"
GALLERY_ROOT="$archive" EVIDENCE=docs/evidence/qaffal \
  ONLY=encore npx tsx scripts/gallery.mjs --before
```

## Check the full game

`npm run match` exercises taps, drags, scoring, history, replay download, restart and resume for Bo 4, Arabic Bo 6 and Old Kout. Each run saves the initial commitment, advances the browser clock through bot turns and verifies the downloaded JSON against that commitment.

[The mobile check](../scripts/mobile.mjs) exercises onboarding, Hokom, page lifecycle events, drag interruption and a Bawan share preview in Chromium and WebKit. Chromium also simulates safe-area insets. Browser emulation cannot verify a physical handset's audio output, native share targets or OS background suspension. Repeat these checks on iPhone Safari and Android Chrome. Switch apps during a turn and during playback, then check the same seat, visible score, sound, and share sheet on return.

## Earlier evidence

Danah's [paired phones](evidence/danah/watch/seats.mp4) show a player opening the QR link, switching languages, changing seats and accepting a swap. The [suit audition](evidence/danah/watch/suits.mp3) plays both voices calling سبيت، حاس، ديمن، كلفس.
