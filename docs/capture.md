# Capturing a release

Use Node 22+, Chromium, and FFmpeg with the MJPEG decoder, libx264, Opus and AAC. The Ubuntu `ffmpeg` package includes these codecs. A display and an OS audio recorder are unnecessary.

```sh
sudo apt-get update
sudo apt-get install -y ffmpeg
npm ci
npx playwright install --with-deps chromium
npm run build
npm run visual
```

If Chromium is already installed, skip the Playwright browser install and set `CHROMIUM_PATH`. For example, to capture the release with system Chromium, run

```sh
CHROMIUM_PATH=/usr/bin/chromium EVIDENCE=docs/evidence/diwaniya npm run visual
```

The default output directory is `artifacts/visual`. Each run replaces the following files in the selected directory.

| Prefix | Table | Viewport |
| --- | --- | --- |
| `desktop` | English Bo 4 | 1440 × 900 |
| `phone` | English Bo 4, touch | 390 × 844 |
| `phone-ar` | Arabic Bo 6, RTL, touch | 390 × 844 |

For each prefix, inspect `-bid.png` and `-play.png` and watch the `.mp4` with audio. Check card indices, hand spacing, portraits, calls, active controls, trick order and collection. Review Arabic shaping and direction on the six-seat table.

The script starts a temporary loopback Vite preview of the existing build. Each fresh browser context starts a solo game via the UI and plays two tricks. The shuffle, bids and bot moves vary. Playwright records Chromium frames and taps the game’s Web Audio output after a real user gesture. FFmpeg aligns the two streams on the browser clock. The capture fails on missing card images, page exceptions, HTTP errors, inaccessible actions, wrong table or trick counts, absent video, silent audio or excessive duration mismatch.

## Finish a match

Run `npm run match` against the same build to exercise taps, drags, scoring, history and the verification download for Bo 4, Arabic Bo 6 and Old Kout. The test saves each initial commitment, bids aggressively to reach a 31-point target quickly, advances the browser clock through bot turns and verifies the downloaded JSON against that commitment. The screenshots are in `artifacts/`. For this release the result and scoreboard come from `end6.png` and `report0.png`.
