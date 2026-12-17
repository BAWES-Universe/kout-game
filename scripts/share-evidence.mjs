// Use the actual Save image button, then read the QR on the downloaded PNG.
// A card shared from a private result must lead home, never to the host's seat.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import scan from 'jsqr'

export async function saveCard(page, tap, dir, name, type = 'moment', shot) {
  const sheet = '#share-card[data-type=' + type + ']'
  const save = sheet + ' [data-download]:enabled'
  await page.locator(save).waitFor()
  await page.locator(sheet + ' img[data-preview]').evaluate((img) => img.decode())
  if (shot) await shot(name + '-share')

  const [card] = await Promise.all([page.waitForEvent('download'), tap(save)])
  assert.match(card.suggestedFilename(), /\.png$/i)
  const path = await card.path()
  const png = await readFile(path)
  assert.equal(png.subarray(1, 4).toString(), 'PNG')
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  assert(width >= 1000 && height >= width, 'Share card must be high resolution')
  const rgba = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-threads',
      '1',
      '-i',
      path,
      '-threads',
      '1',
      '-frames:v',
      '1',
      '-pix_fmt',
      'rgba',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  )
  const qr = scan(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength), width, height)
  const { origin, pathname } = new URL(page.url())
  assert.equal(qr?.data, origin + pathname, 'Check QR contrast and remove any private invite')
  // The browser exports a full-size PNG. Store a lighter proof at identical
  // dimensions in the checked-in gallery after decoding the original.
  if (process.env.CARD_PROOFS === 'webp') {
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-threads',
      '1',
      '-i',
      path,
      '-c:v',
      'libwebp',
      '-quality',
      '89',
      '-threads',
      '1',
      join(dir, name + '-card.webp'),
    ])
  } else await copyFile(path, join(dir, name + '-card.png'))
  await tap('#share-card [data-dismiss]')
  await page.locator('#share-card').waitFor({ state: 'detached' })
  console.log(path, width + '×' + height, 'QR leads home')
}
