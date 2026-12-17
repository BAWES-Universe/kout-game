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
CHROMIUM_PATH=/usr/bin/chromium EVIDENCE=docs/evidence/danah/watch npm run visual
```

The default output directory is `artifacts/visual`. Each run replaces the following files in the selected directory.

| Prefix | Table | Viewport |
| --- | --- | --- |
| `desktop` | English Bo 6 | 1440 × 900 |
| `desktop-ar` | Arabic Bo 4 | 1440 × 900 |
| `phone` | English Bo 4 | 390 × 844 |
| `phone-ar` | Arabic Bo 6 | 390 × 844 |
| `five` | Arabic, five made for +5 | 390 × 844 |
| `double` | English, five broken for +10 | 390 × 844 |
| `bawan` | Arabic, deciding hand of a first-deal sweep | 390 × 844 |
| `kout` | English, deciding hand of a 51–0 shutout | 1440 × 900 |

Review all eight MP4s with audio. For each of the four openings, inspect the title, call and play screenshots. Check card indices, hand spacing, portraits, active controls and collection. Check Arabic shaping and direction at both table sizes. `ONLY=phone-ar,kout` limits the run.

The script starts a loopback Vite preview of the production build. Each opening starts with an empty browser profile. The Arabic runs leave coaching enabled. The English runs switch languages and opt out of tips. The app deals randomly and plays through the opening hands, stopping sooner if the call is settled. To show rare wins on demand, [positions.mjs](../scripts/positions.mjs) reconstructs four legal local practice saves from known seeds and moves up to the deciding play. The script resumes those matches and plays the deciding card through the UI. No scores are injected.

Playwright records Chromium frames and taps the game’s Web Audio output after a real user gesture. FFmpeg aligns the two streams on the browser clock. The capture fails on missing images, page exceptions, HTTP errors, inaccessible actions, wrong counts or results, absent video, silent audio or excessive duration mismatch.

The [comparison gallery](evidence/danah/gallery.md) gives separate instructions for capturing both releases in four layouts. Gallery and video output must stay in separate directories.

## Paired phones and suit calls

The evidence folder also includes a supplementary [two-phone recording](evidence/danah/watch/seats.mp4). To recreate the scene, use two fresh 390 × 844 browser contexts and follow the [seating test](../scripts/seating.mjs) with motion on. Start an Arabic Bo 6 room on the right. Open the QR link on the left, join as a guest and switch that guest to English. Take seat 3 and offer to swap with seat 1. Accept on the right and start. The two recordings use the same start time, sit side by side and keep the host’s audio. The [suit audition](evidence/danah/watch/suits.mp3) plays the four edited suit calls for each speaker in deck order.

## Finish a match

Run `npm run match` against the same build to exercise taps, drags, scoring, history, replay download, restart and resume for Bo 4, Arabic Bo 6 and Old Kout. The test saves each initial commitment, calls aggressively to reach a 31-point target quickly, advances the browser clock through bot turns and verifies the downloaded JSON against that commitment. Screenshots stay in `artifacts/`.
