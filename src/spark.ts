import { Application, Graphics } from 'pixi.js'
import { reduced } from './design'

// Sleep between bursts. The cards stay native buttons for screen readers and touch.
export async function init() {
  const app = new Application()
  await app.init({
    resizeTo: window,
    resolution: Math.min(1.65, devicePixelRatio, Math.sqrt(1_400_000 / (innerWidth * innerHeight))),
    autoDensity: true,
    antialias: true,
    backgroundAlpha: 0,
    preference: 'webgl',
    autoStart: false,
  })
  app.canvas.setAttribute('aria-hidden', 'true')
  app.canvas.id = 'spark'
  document.body.append(app.canvas)
  const particles = new Graphics()
  app.stage.addChild(particles)
  const palette = [0xffd979, 0xffefc1, 0xd99234, 0xffbb54, 0xeee9a6]
  let frame = 0
  return (rect: DOMRect, count: number) => {
    if (document.hidden || reduced()) return
    cancelAnimationFrame(frame)
    const start = performance.now()
    const scale = Math.min(innerHeight, innerWidth) / 850
    const dust = Array.from({ length: count }, (_, i) => {
      const a = Math.random() * Math.PI * 2
      const v = (count > 50 ? 500 : 180) * (0.3 + Math.random()) * scale
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 140 * scale,
        life: 0.4 + Math.random() * (count > 50 ? 1.6 : 0.5),
        r: 1 + Math.random() * 4,
        color: palette[i % palette.length],
      }
    })
    function draw(now: number) {
      const t = (now - start) / 1000
      particles.clear()
      for (const p of dust) {
        if (t >= p.life) continue
        const x = p.x + p.vx * t
        const y = p.y + p.vy * t + 260 * scale * t * t
        const s = p.r * (1 - t / p.life)
        particles.poly([x - s, y, x, y - 2 * s, x + s, y, x, y + 2 * s]).fill(p.color)
        particles.circle(x, y, s * 2).fill({ color: p.color, alpha: 0.09 })
      }
      app.render()
      if (t < 0.92) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
  }
}
