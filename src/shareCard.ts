import { ar, t } from './design'
import type { Stats } from './game/progress'
import { badge, rankTitle } from './medals'

async function image(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

// A purpose-built card, not a screenshot of the dialog. No invite URL,
// room details, friends or identifiers are included in the exported image.
async function playerCard(p: Stats) {
  const path = import.meta.env.BASE_URL + 'art/'
  const [sky, portraits, insignia] = await Promise.all([
    image(path + 'harbour.svg'),
    image(path + 'portraits.webp'),
    image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(badge(p.level))),
  ])
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1080
  const c = canvas.getContext('2d')!
  const sea = c.createLinearGradient(0, 362, 0, 1080)
  sea.addColorStop(0, '#0c282a')
  sea.addColorStop(0.45, '#144144')
  sea.addColorStop(1, '#07171e')
  c.fillStyle = sea
  c.fillRect(0, 0, 1080, 1080)
  c.drawImage(sky, 0, 0, 1080, 365)
  const gold = c.createLinearGradient(0, 0, 0, 1080)
  for (const [i, colour] of ['#d99c59', '#ffedb3', '#a57639', '#ffcf89', '#bc783c'].entries()) {
    gold.addColorStop(i / 4, colour)
  }
  c.strokeStyle = gold
  for (const offset of [20, 30]) {
    c.lineWidth = offset === 20 ? 5 : 2
    c.beginPath()
    c.roundRect(offset, offset, 1080 - 2 * offset, 1080 - 2 * offset, 50)
    c.stroke()
  }
  c.beginPath()
  c.arc(540, 240, 155, 0, 2 * Math.PI)
  c.lineWidth = 16
  c.stroke()
  c.save()
  c.clip()
  const w = portraits.width / 4
  const h = portraits.height / 2
  c.drawImage(portraits, w * (p.avatar % 4), h * Math.floor(p.avatar / 4), w, h, 385, 85, 310, 310)
  c.restore()
  c.drawImage(insignia, 605, 292, 138, 138)
  function write(str: string, x: number, y: number, size: number, colour: string, max = 920) {
    c.fillStyle = colour
    c.textAlign = 'center'
    c.direction = ar ? 'rtl' : 'ltr'
    c.font = `700 ${size}px "DM Sans Variable", "Noto Sans Arabic Variable", sans-serif`
    c.fillText(str, x, y, max)
  }
  write(p.name, 540, 518, 78, '#fff3d7')
  write(rankTitle(p.level) + t('   ·   Level ', '   ·   مستوى ') + p.level, 540, 612, 47, '#ffcf89')
  for (const y of [677, 912]) {
    c.strokeStyle = '#f6cf8f88'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(126, y)
    c.lineTo(954, y)
    c.stroke()
  }
  const values = [
    [t('Wins', 'فوز'), p.wins],
    [t('Points', 'نقاط الترتيب'), p.points],
    [t('Badges', 'أوسمة'), p.achievements.length],
  ] as const
  values.forEach(([name, value], i) => {
    const x = 540 + (ar ? 1 - i : i - 1) * 300
    write(String(value), x, 795, 82, '#ffda98', 280)
    write(name, x, 860, 38, '#c9e4da', 280)
  })
  write(t('K O U T', 'كوت'), 540, 1007, 48, '#ffdb9d')
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png'),
  )
}

export async function shareCard(p: Stats) {
  const blob = await playerCard(p)
  const file = new File([blob], 'Kout.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: t('My Kout card', 'بطاقتي بالكوت') })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      // Browsers with a short gesture window may require a regular download.
    }
  }
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(blob)
  anchor.download = file.name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000)
}
