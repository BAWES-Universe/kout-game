import { reduced } from './design'
import type { Moment } from './moment'

// The stage is measured in logical pixels. Render a bounded number of sparks
// into one transparent surface, then give its backing store back to the phone.
export function illuminate(canvas: HTMLCanvasElement, kind: Moment) {
  if (document.hidden || kind === 'pass') return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(1200000 / (w * h)))
  canvas.width = w * scale
  canvas.height = h * scale
  ctx.scale(scale, scale)
  ctx.globalCompositeOperation = 'lighter'
  const tau = Math.PI * 2
  const radius = Math.min(w, h)
  const start = performance.now()
  const flash = (x: number, y: number, r: number, color: string, strength: number) => {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, '#0000')
    ctx.globalAlpha = Math.min(1, Math.max(0, strength))
    ctx.fillStyle = grad
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const stroke = (
    x: number,
    y: number,
    dx: number,
    dy: number,
    width: number,
    color: string,
    opacity: number,
  ) => {
    ctx.globalAlpha = Math.max(0, Math.min(opacity, 1))
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + dx, y + dy)
    ctx.strokeStyle = color
    ctx.stroke()
  }
  // Exponential air resistance on burning trails, gravity after the bloom.
  const firework = (cx: number, cy: number, t: number, size: number) => {
    if (t < -0.4 || t > 1.9) return
    if (t < 0) {
      const y = cy + (h * 0.8 - cy) * (t / 0.4) ** 2
      stroke(cx, y, 1, 36, 2, '#ffb645', 1)
      flash(cx, y, 23, '#ffc169', 1)
      return
    }
    const reach = size * (1 - Math.exp(-3 * t))
    const fall = radius * 0.098 * t * t
    flash(cx, cy, size * 1.32, '#ffad43', 0.8 - t * 1.8)
    for (let i = 0; i < 72; i++) {
      const a = 2.39996 * i
      const factor = Math.sqrt(1 - (i / 72) ** 2)
      const dx = Math.cos(a) * factor,
        dy = Math.sin(a) * factor
      const x = cx + dx * reach,
        y = cy + dy * reach + fall
      const alpha = Math.max(0, 1 - t * 0.67) * (0.7 + 0.3 * Math.cos(17 * t + i))
      const tail = (size - reach) * 0.25
      stroke(x, y, -dx * tail, -dy * tail - t * 4, 1.3, '#ffb336', alpha)
      stroke(x, y, 0, 2, 1.7, '#ffeaaa', alpha)
    }
    for (let i = 0; i < 22; i++) {
      const ripple = Math.cos(i * 314 + t * 4)
      stroke(
        cx + ripple * size * 0.53,
        h * 0.71 + i * h * 0.009,
        10 + 8 * ripple,
        0,
        1.7,
        '#ffaf46',
        0.55 - t * 0.43,
      )
    }
  }
  const dust = Array.from({ length: w < 500 ? 62 : 115 }, () => ({
    angle: Math.random() * tau,
    speed: 0.16 + Math.random() * 0.77,
    phase: Math.random(),
    x: Math.random() * w,
    y: Math.random() * h * 0.86,
  }))
  const dusk = kind === 'loss' || kind === 'miss',
    dawn = kind === 'comeback'
  const length = kind === 'kout' ? 5.5 : kind === 'made' || kind === 'miss' ? 1.75 : 3.8
  let last = 0
  function draw(now: number) {
    const t = (now - start) / 1000
    if (!canvas.isConnected || t >= length || document.hidden || reduced()) {
      canvas.width = canvas.height = 1
      return
    }
    requestAnimationFrame(draw)
    if (now - last < 24) return
    last = now
    ctx!.clearRect(0, 0, w, h)
    const fade = Math.min(1, length - t)
    if (kind === 'kout') {
      firework(w * 0.5, h * 0.28, t - 0.32, radius * 0.32)
      firework(w * 0.17, h * 0.39, t - 0.645, radius * 0.225)
      firework(w * 0.8, h * 0.33, t - 1.29, radius * 0.25)
      firework(w * 0.28, h * 0.29, t - 2.36, radius * 0.19)
      firework(w * 0.68, h * 0.21, t - 2.58, radius * 0.2)
      firework(w * 0.5, h * 0.32, t - 3.225, radius * 0.41)
    }
    if (kind === 'bawan') {
      // Nine nacre points sweep up from the sea to crown the falcon.
      for (let i = 0; i < 9; i++) {
        const u = Math.min(1, Math.max(0, (t - (Math.floor(i / 3) * 0.365 + (i % 3) * 0.09)) / 0.8))
        const a = (i - 4) * 0.295
        const x = w * 0.5 + Math.sin(a) * radius * 0.45 * u
        const y = h * 0.8 - (h * 0.4 + radius * 0.225 * Math.cos(a)) * (1 - (1 - u) ** 3)
        const light = u * fade
        flash(x, y, 19, '#ffa723', light)
        flash(x, y, 5 + u * 3, '#ffffdf', light)
        stroke(x - 4, y, 8, 0, 1, '#fffffc', light)
        stroke(x, y - 8, 0, 16, 1, '#fffffc', light)
      }
    }
    if (dawn || kind === 'win') {
      const rise = dawn ? Math.min(1, t / 1.59) : 1
      const x = w * (0.32 + rise * 0.09),
        y = h * (0.74 - 0.43 * rise)
      flash(x, y, radius * 0.69, '#ffb130', (0.48 + 0.26 * Math.sin(t * 3)) * fade)
      for (let i = 0; i < 13; i++) {
        const a = i * 0.54 + t * 0.04
        stroke(
          x,
          y,
          w * Math.cos(a),
          w * Math.sin(a),
          radius * (0.02 + 0.05 * Math.sin(i) ** 2),
          '#ffce67',
          0.067 * fade,
        )
      }
    }
    for (const p of dust) {
      const a = p.angle,
        b = p.speed,
        age = (p.phase + t * 0.36) % 1
      const intensity = Math.sin(age * Math.PI) * fade
      if (kind === 'break') {
        // Two opposing currents of chips fall away from the cut.
        const f = t - p.phase * 0.48
        if (f < 0 || f > 2) continue
        const x = w * 0.5 + (p.x - w * 0.5) * f * 2.2,
          y = h * (0.54 - 0.62 * b * f + 0.45 * f * f)
        stroke(
          x,
          y,
          8 * Math.sin(a + f * 3),
          12 * Math.cos(a + f * 4),
          2 + b * 3,
          '#ff6033',
          (0.93 - 0.54 * f) * b,
        )
      } else if (dusk) {
        const glint = b * intensity
        stroke(p.x, p.y, 1, 2, 1.3, '#c5d9ff', glint)
        const y = h * (0.675 + age * 0.26)
        stroke(p.x + 14 * Math.cos(t + a), y, 20 * age, 0, 1.4, '#9fafff', glint * 0.66)
      } else if (kind === 'big' || kind === 'bawan') {
        const spread = radius * age * age * b
        const x = w / 2 + spread * Math.cos(a),
          y = h * 0.45 + spread * Math.sin(a)
        stroke(x, y, Math.cos(a) * spread * 0.1, Math.sin(a) * spread * 0.1, 1.65, '#ffad36', intensity)
      } else {
        const x = p.x + Math.sin(a + age * 5) * 17,
          y = h * (0.85 - age * b)
        stroke(x, y, 1, 2 + b * 3, b * 2.7, '#ffca56', intensity)
      }
    }
  }
  requestAnimationFrame(draw)
}
