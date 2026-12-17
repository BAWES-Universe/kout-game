import { ar, t, team } from './design'
import { badge } from './medals'
import { scene, type Moment } from './moment'
import { inviteQR } from './qr'
import type { Profile } from './session'

// This is the entire data boundary for a public PNG. No private invitations,
// opponent names, current hands, seeds or player identifiers reach the painter.
export type Print = { headline: string; label: string; subject: Profile } & (
  | { type: 'moment'; kind: Moment; scores: [number, number]; teams: number[][] }
  | { type: 'profile'; level: number; wins: number; points: number; badges: number }
  | { type: 'level'; level: number; previous: number }
)

const background = '#082126'
const cream = '#fff4d9'
const sans = '"DM Sans Variable", "Noto Sans Arabic Variable", sans-serif'
const arabic = '"Aref Ruqaa", "Noto Sans Arabic Variable", serif'
const english = '"Cormorant Garamond", serif'
const art = import.meta.env.BASE_URL + 'art/'

async function picture(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

function vector(svg: string) {
  return picture('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
}

type Pen = CanvasRenderingContext2D
type Paint = string | CanvasGradient

function gradient(c: Pen, from: number, to: number, stops: string[]) {
  const g = c.createLinearGradient(0, from, 0, to)
  stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop))
  return g
}

function foil(c: Pen, y: number, height: number) {
  return gradient(c, y - height / 2, y + height / 2, ['#ffd078', '#fff7cf', '#ffcd74', '#da8e42', '#ffdc86'])
}

function circle(c: Pen, x: number, y: number, r: number, paint: Paint) {
  c.fillStyle = paint
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

function portrait(
  c: Pen,
  portraits: HTMLImageElement,
  index: number,
  x: number,
  y: number,
  r: number,
  ring: Paint,
) {
  const w = portraits.width / 4
  const h = portraits.height / 2
  c.save()
  c.shadowColor = '#0009'
  c.shadowBlur = 12
  c.shadowOffsetY = 6
  circle(c, x, y, r + 8, '#05171b')
  c.shadowColor = 'transparent'
  circle(c, x, y, r + 5, ring)
  circle(c, x, y, r, '#351812')
  c.clip()
  c.drawImage(portraits, w * (index % 4), h * Math.floor(index / 4), w, h, x - r, y - r, r * 2, r * 2)
  c.restore()
}

// Eight-pointed pearl settings on the engraved rim.
function star(c: Pen, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.fillStyle = foil(c, 0, r * 2)
  c.beginPath()
  for (let i = 0; i < 8; ++i) {
    c.lineTo(0, -r)
    c.rotate(Math.PI / 8)
    c.lineTo(0, -r * 0.56)
    c.rotate(Math.PI / 8)
  }
  c.fill()
  circle(c, 0, 0, r * 0.41, '#915d28')
  circle(c, 0, 0, r * 0.33, '#fff2ce')
  c.restore()
}

function frame(c: Pen) {
  c.save()
  c.shadowColor = '#0008'
  c.shadowBlur = 7
  c.strokeStyle = gradient(c, 0, 1350, ['#eda952', '#fff8cc', '#91581d', '#ffda90', '#aa6827', '#ffe3a3'])
  for (const [margin, width] of [
    [18, 6],
    [31, 2],
  ]) {
    c.lineWidth = width
    c.beginPath()
    c.roundRect(margin, margin, 1080 - 2 * margin, 1350 - 2 * margin, 48 - margin / 2)
    c.stroke()
  }
  for (const x of [50, 1030]) {
    for (const y of [50, 1300]) star(c, x, y, 25)
  }
  c.restore()
}

// Size to the ink bounds. Aref's dots and deep descenders can otherwise
// collide with the score in some Kuwaiti calls.
function write(
  c: Pen,
  text: string | number,
  x: number,
  y: number,
  size: number,
  paint: string,
  max: number,
  face = sans,
  depth = false,
) {
  const str = String(text)
  c.save()
  c.textAlign = 'center'
  c.direction = ar ? 'rtl' : 'ltr'
  c.font = `700 ${size}px ${face}`
  const m = c.measureText(str)
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const scale = Math.min(1, max / width, size / height)
  c.translate(x, y)
  c.scale(scale, scale)
  const baseline = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
  c.fillStyle = paint === 'foil' ? foil(c, 0, height) : paint
  if (depth) {
    c.shadowColor = '#010b0c'
    c.shadowBlur = 30
    c.shadowOffsetY = 12
    c.strokeStyle = '#1d110e'
    c.lineWidth = 10
    c.lineJoin = 'round'
    c.strokeText(str, 0, baseline)
    c.shadowColor = 'transparent'
    c.strokeStyle = '#985924'
    c.lineWidth = 5
    c.strokeText(str, 0, baseline + 3)
  }
  c.fillText(str, 0, baseline)
  c.restore()
  return width * scale
}

function score(c: Pen, portraits: HTMLImageElement, p: Extract<Print, { type: 'moment' }>) {
  for (const i of [0, 1]) {
    const x = (ar ? i === 0 : i === 1) ? 775 : 305
    const colour = i === 0 ? '#84ead4' : '#ff9e80'
    const avatars = p.teams[i]
    const glow = c.createRadialGradient(x, 842, 20, x, 842, 233)
    glow.addColorStop(0, colour + '30')
    glow.addColorStop(1, colour + '00')
    c.fillStyle = glow
    c.fillRect(x - 233, 609, 466, 466)
    avatars.forEach((portraitId, j) =>
      portrait(c, portraits, portraitId, x + (j - (avatars.length - 1) / 2) * 74, 794, 47, colour),
    )
    write(c, p.scores[i], x, 921, 154, cream, 340)
    write(c, team(i === 0), x, 1022, 48, colour, 220)
  }
  star(c, 540, 916, 28)
}

function achievement(
  c: Pen,
  insignia: HTMLImageElement,
  portraits: HTMLImageElement,
  p: Exclude<Print, { type: 'moment' }>,
) {
  portrait(c, portraits, p.subject.avatar, 540, 259, 166, foil(c, 259, 340))
  c.drawImage(insignia, 602, 283, 156, 156)
  if (p.type === 'profile') {
    const stats = [
      [t('Wins', 'فوز'), p.wins],
      [t('Points', 'نقاط'), p.points],
      [t('Badges', 'أوسمة'), p.badges],
    ] as const
    stats.forEach(([name, value], i) => {
      const x = 540 + (ar ? 1 - i : i - 1) * 302
      write(c, value, x, 850, 110, cream, 266)
      write(c, name, x, 960, 42, '#a9e7d8', 270)
    })
  } else {
    const from = ar ? 785 : 295
    write(c, p.previous, from, 853, 125, '#b6d5cf', 330)
    write(c, p.level, 1080 - from, 853, 166, 'foil', 330)
    write(c, t('Level', 'المستوى'), 540, 977, 47, cream, 460)
    c.save()
    c.translate(540, 853)
    c.scale(ar ? -1 : 1, 1)
    c.strokeStyle = '#ffd08d'
    c.lineWidth = 11
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.stroke(new Path2D('M-58 0H58M26 -32L58 0 26 32'))
    c.restore()
  }
}

export async function printCard(p: Print, url: string) {
  const hero = p.type === 'moment' ? 'qaffal/' + scene(p.kind) : 'dusk'
  const [painting, portraits, logo, lattice, qr, insignia] = await Promise.all([
    picture(art + hero + '.webp'),
    picture(art + 'portraits.webp'),
    picture(art + (ar ? 'danah' : 'kout') + '.webp'),
    picture(art + 'lattice.svg'),
    vector(
      inviteQR(url)
        .replace('<svg ', '<svg width="200" height="200" ')
        .replace('"white"', '"#fff4d9"')
        .replace('"black"', '"#021c22"'),
    ),
    p.type === 'moment' ? null : vector(badge(p.level)),
    document.fonts.load(`700 120px ${arabic}`, 'كوت'),
    document.fonts.load(`700 120px ${english}`, 'Kout'),
    document.fonts.load(`700 60px ${sans}`, 'اللعب 123 Kout'),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')!
  c.fillStyle = background
  c.fillRect(0, 0, 1080, 1350)
  const cover = Math.max(1080 / painting.width, 680 / painting.height)
  const w = painting.width * cover
  const h = painting.height * cover
  c.drawImage(painting, (1080 - w) / 2, (680 - h) / 2, w, h)
  c.fillStyle = gradient(c, 250, 684, ['#08212600', '#08212622', '#08212699', background])
  c.fillRect(0, 0, 1080, 1350)
  const shade = c.createRadialGradient(540, 530, 310, 540, 530, 900)
  shade.addColorStop(0, '#02192300')
  shade.addColorStop(1, '#00090bd9')
  c.fillStyle = shade
  c.fillRect(0, 0, 1080, 1350)
  c.save()
  c.globalAlpha = 0.11
  for (const x of [0, 960]) {
    for (let y = 600; y <= 1200; y += 120) {
      c.drawImage(lattice, x, y, 120, 120)
    }
  }
  c.restore()
  frame(c)

  // WebKitGTK can drop dots and misplace the baseline with Aref Ruqaa.
  // The bundled 100px sample normally rises 86px. Use Noto when the
  // canvas shaper reports only the base letters (48px).
  c.font = `700 100px ${arabic}`
  c.direction = 'rtl'
  const display = !ar ? english : c.measureText('نوخذة').actualBoundingBoxAscent >= 70 ? arabic : sans
  const profile = p.type === 'profile'
  write(c, p.headline, 540, 545, profile ? 125 : 175, 'foil', 930, profile ? sans : display, true)
  const width = write(c, p.label, 540, 684, p.type === 'level' ? 54 : 44, '#ffdf9f', 698)
  c.fillStyle = '#d7af6e99'
  for (const direction of [-1, 1]) {
    const x = 540 + direction * (width / 2 + 47)
    c.fillRect(x, 684, direction * (444 - width / 2 - 47), 2)
    star(c, x, 684, 15)
  }
  if (p.type === 'moment') score(c, portraits, p)
  else achievement(c, insignia!, portraits, p)

  c.fillStyle = '#d7af6e80'
  c.fillRect(94, 1069, 892, 2)
  star(c, 540, 1069, 16)
  c.drawImage(logo, ar ? 727 : 66, 1096, 287, 191)
  const qrX = ar ? 80 : 800
  c.beginPath()
  c.roundRect(qrX, 1092, 200, 200, 16)
  c.strokeStyle = foil(c, 1192, 200)
  c.lineWidth = 7
  c.stroke()
  c.save()
  c.clip()
  c.drawImage(qr, qrX, 1092, 200, 200)
  c.restore()
  const center = ar ? 509 : 571
  const call = t('Play Kout', 'نلعب كوت؟')
  write(
    c,
    profile ? t('Your turn', 'دورك') : t('From ', 'من ') + p.subject.name,
    center,
    1160,
    47,
    cream,
    395,
  )
  write(c, call, center, 1235, 66, '#ffe49d', 390, display)

  return new Promise<File>((resolve, reject) =>
    canvas.toBlob((blob) => {
      // Release the canvas backing store immediately on mobile Safari.
      canvas.width = canvas.height = 1
      if (blob)
        resolve(
          new File([blob], 'Kout-' + (p.type === 'moment' ? p.kind : p.type) + '.png', { type: 'image/png' }),
        )
      else reject(new Error('No image'))
    }, 'image/png'),
  )
}
