import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// Installed before navigation. Mirror only the final output. The game still
// creates, unlocks, mixes and plays its audio in response to real UI gestures.
export function installAudioTap() {
  const connect = AudioNode.prototype.connect
  let tap
  AudioNode.prototype.connect = function (destination, ...args) {
    const result = connect.call(this, destination, ...args)
    if (destination === this.context.destination && this.context instanceof AudioContext) {
      tap ??= this.context.createMediaStreamDestination()
      connect.call(this, tap, ...args)
    }
    return result
  }
  window.startAudioCapture = () => {
    if (!tap || tap.context.state !== 'running') throw new Error('Audio is not playing')
    const recorder = new MediaRecorder(tap.stream, { mimeType: 'audio/webm;codecs=opus' })
    const clip = new Promise(resolve => {
      recorder.ondataavailable = event => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(event.data)
      }
    })
    window.stopAudioCapture = async () => {
      recorder.stop()
      return { until: Date.now(), base64: await clip }
    }
    recorder.start()
    return Date.now()
  }
}

// CDP timestamps come from the browser's wall clock, just like the audio
// recorder's timestamps. Resample by time so dropped and idle frames never
// change the pace of play or the alignment of voices, snaps and music.
export async function record(page, scratch, output) {
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  const fps = 30
  cdp.on('Page.screencastFrame', ({ sessionId, metadata, data }) => {
    void cdp.send('Page.screencastFrameAck', { sessionId })
    const time = metadata.timestamp * 1000
    if (frames.length && time - frames.at(-1).time < 1000 / fps - 2) return
    frames.push({ time, image: Buffer.from(data, 'base64') })
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 91 })
  const audioStart = await page.evaluate(() => window.startAudioCapture())
  return async videoStart => {
    const { until, base64 } = await page.evaluate(() => window.stopAudioCapture())
    await cdp.send('Page.stopScreencast')
    const usable = frames.filter(f => f.time >= videoStart)
    assert(usable.length > 30, 'Missing live game footage')
    const sound = join(scratch, 'mix.webm')
    await writeFile(sound, Buffer.from(base64, 'base64'))
    // Keep the four-language/device reel small enough to review on a phone.
    // Compact copies preserve 30 fps and the phone viewport. Desktop shrinks
    // to 1152×720, with full resolution stills kept in the comparison gallery.
    const compact = process.env.REEL === 'compact'
    const ffmpeg = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-threads', '2', '-i', 'pipe:0',
      '-ss', String((videoStart - audioStart) / 1000), '-i', sound,
      '-c:v', 'libx264', '-threads', '4', '-pix_fmt', 'yuv420p',
      ...(compact
        ? ['-vf', "scale=w='min(1152,iw)':h=-2:flags=lanczos", '-crf', '26', '-preset', 'fast']
        : ['-crf', '18', '-preset', 'veryfast']),
      // Headless Chromium can emit sparse Opus timestamps when CPU-bound.
      // Follow those timestamps instead of concatenating the decoded samples.
      '-af', 'aresample=async=1000:first_pts=0', '-c:a', 'aac', '-b:a', compact ? '96k' : '160k',
      '-movflags', '+faststart', output,
    ], { stdio: ['pipe', 'ignore', 'inherit'] })
    const finished = once(ffmpeg, 'close')
    let frame = 0
    for (let i = 0; i < (until - videoStart) * fps / 1000; i++) {
      const time = videoStart + i * 1000 / fps
      while (usable[frame + 1]?.time <= time) frame++
      if (!ffmpeg.stdin.write(usable[frame].image)) await once(ffmpeg.stdin, 'drain')
    }
    ffmpeg.stdin.end()
    assert.equal((await finished)[0], 0, 'ffmpeg encoding failed')
    const pcm = execFileSync('ffmpeg', [
      '-v', 'error', '-i', output, '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1',
    ], { maxBuffer: 4 * 1024 * 1024 })
    assert(Math.abs(pcm.length / 16 - (until - videoStart)) < 500, 'Audio and video drifted')
    assert(new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2).some(n => Math.abs(n) > 512),
      'Captured game is silent')
    console.log(`${output} · ${((until - videoStart) / 1000).toFixed(1)}s · ${usable.length} frames`)
  }
}
