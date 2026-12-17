// A self-contained deck. Paths (including lettering) keep every index identical
// in a Pixi texture and an <img>, independent of the device’s installed fonts.
import type { Suit } from './game/rules'

const ink = '#141c26'
const ruby = '#c51230'
const blue = '#116162'
const wine = '#9c1831'
const cream = '#fff6df'
const gilt = '#e9b653'
const gold = 'url(#gold)'
const skin = '#ffe0ad'

/** Centered on (0, 0), nominal size 40 × 40. */
export const suitPath: Record<Suit, string> = {
  H: 'M0 19C-4 12-20 3-20-7C-20-19-7-23 0-13C7-23 20-19 20-7C20 3 4 12 0 19Z',
  D: 'M0-22Q9-9 17 0Q9 9 0 22Q-9 9-17 0Q-9-9 0-22Z',
  C: 'M-2-2C-15-10-8-21 0-21C8-21 15-10 2-2C12-10 20-4 20 4C20 13 9 18 2 8Q3 16 10 20H-10Q-3 16-2 8C-9 18-20 13-20 4C-20-4-12-10-2-2Z',
  S: 'M0-21C5-14 19-7 19 3C19 14 8 17 2 9Q3 16 10 20H-10Q-3 16-2 9C-8 17-19 14-19 3C-19-7-5-14 0-21Z',
}

const letters: Record<string, string> = {
  A: 'M-21 24V20L-17 19L-3-24H4L18 19L22 20V24H1V20L7 19L4 9H-8L-11 19L-6 20V24ZM-7 4H3L-2-12Z',
  K: 'M-20-24H0V-20L-5-19V-1L10-19L5-20V-24H22V-20L17-19L4-4L19 19L23 20V24H2V20L7 19L-2 4L-5 8V19L0 20V24H-20V20L-15 19V-19L-20-20Z',
  Q: 'M-3 24C-25 21-25-25 0-25C24-25 25 17 6 23Q11 28 20 26L21 29C12 35 3 33-3 24ZM-8 0C-8 26 8 26 8 0C8-27-8-27-8 0Z',
  J: 'M-6-24H17V-20L12-19V8C12 30-16 29-17 17C-18 9-6 8-7 17Q-6 20-4 20Q2 20 2 9V-19L-6-20Z',
  10: 'M-24 24V20L-19 19V-15L-24-13V-18L-12-24H-10V19L-6 20V24ZM-4 0C-4-33 25-33 25 0C25 33-4 33-4 0ZM6 0C6 27 15 27 15 0C15-27 6-27 6 0Z',
  9: 'M-15 20L-12 16C-4 22 5 18 6 3C-5 12-17 4-17-8C-17-30 17-33 17-4C17 21-2 32-15 20ZM6-3C8-24-7-25-7-9C-7 1 0 4 6-3Z',
  8: 'M-7 0C-25-13-8-30 7-24C18-20 19-8 7-2C27 11 12 31-8 23C-20 18-20 6-7 0ZM3-5C13-18 0-25-5-18C-9-13-2-8 3-5ZM-3 3C-16 20 6 26 7 15C8 10 2 6-3 3Z',
  7: 'M-17-24H17V-18C7-1 6 4 4 24H-8C-8 10-3 3 10-15H-10L-13-8H-17Z',
  5: 'M-12-24H15L13-15H-7L-8-6C23-12 23 25-2 25C-14 25-20 16-14 12C-9 9-7 13-6 17C-4 24 7 20 6 8C6-2-5-4-14 0Z',
  4: 'M-19 8L2-24H11V6H18V13H11V19L16 20V24H-6V20L1 19V13H-19ZM-11 6H1V-13Z',
  3: 'M-16-15C-9-31 15-26 15-14Q15-5 6-2C23 2 17 25-3 25C-14 25-21 16-14 12C-7 9-9 20-3 20C8 20 9-1-6 3V-2C12-6 2-29-12-12Z',
  2: 'M-16-12C-15-29 16-30 16-13C16-2 4 4-8 15H9L13 9H17L15 24H-16V18C-13 12 5 0 5-12C5-21-5-22-6-14C-6-5-16-6-16-12Z',
  O: 'M-19 0C-19-33 19-33 19 0C19 33-19 33-19 0ZM-9 0C-9 27 9 27 9 0C9-27-9-27-9 0Z',
  E: 'M-18-24H16V-11H12L9-19H-3V-3H4L6-9H10V8H6L4 2H-3V19H9L13 11H17V24H-18V20L-13 19V-19L-18-20Z',
  R: 'M-19-24H0C19-24 22-6 8 0L18 19L22 20V24H9L-1 2H-4V19L1 20V24H-19V20L-14 19V-19L-19-20ZM-4-19V-3C10-2 9-20-4-19Z',
}

function path(d: string, fill = 'none', stroke = 'none', width = 1) {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
}
function circle(cx: number, cy: number, r: number, fill: string, stroke = 'none', width = 1) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
}
function group(transform: string, content: string) {
  return `<g transform="${transform}">${content}</g>`
}
function twice(id: string, content: string) {
  return `<g id="${id}">${content}</g><use href="#${id}" transform="rotate(180 100 140)"/>`
}
function repeat(n: number, render: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => render(i)).join('')
}
function pip(x: number, y: number, scale = 1) {
  return `<use href="#pip" transform="translate(${x} ${y}) scale(${scale})"/>`
}

function index(rank: string, color: string) {
  const glyph = letters[rank === '6' ? '9' : rank]
  const letter = group(`translate(30 36) scale(${rank === '10' ? '.93' : '1'} 1) rotate(${rank === '6' ? 180 : 0})`, path(glyph, color))
  return twice('index', letter + pip(30, rank === 'Q' ? 92 : 87, 1.01))
}

function suitField(rank: number) {
  if (rank <= 3) {
    return twice('pair', pip(100, 51, 1.28)) + (rank === 3 ? pip(100, 140, 1.28) : '')
  }
  const pair = (y: number) => pip(72, y, 0.84) + pip(128, y, 0.84)
  const rows = pair(38) + (rank >= 9 ? pair(106) : '') + (rank === 10 ? pip(100, 72, 0.84) : '')
  const middle = (rank >= 6 && rank <= 8 ? pair(140) : '') +
    (rank === 5 || rank === 9 ? pip(100, 140, 0.84) : '') +
    (rank === 7 || rank === 8 ? pip(100, 89, 0.84) : '') +
    (rank === 8 ? pip(100, 191, -0.84) : '')
  return twice('rows', rows) + middle
}

const pigments = `<defs>
  <linearGradient id="paper" x2=".85" y2="1">
    <stop stop-color="#fffdf2"/><stop offset=".38" stop-color="#fffffa"/><stop offset="1" stop-color="#f7edd8"/>
  </linearGradient>
  <linearGradient id="gold" x1=".1" y1="0" x2=".62" y2="1">
    <stop stop-color="#ab7534"/><stop offset=".27" stop-color="#ffdc7f"/><stop offset=".55" stop-color="#d19a42"/><stop offset=".83" stop-color="#ffdf8b"/><stop offset="1" stop-color="#c38b43"/>
  </linearGradient>
</defs>`

const images = new Map<string, string>()

/** Self-contained SVG, at twice the logical resolution for canvas textures. */
export function cardURL(card: string): string {
  const cached = images.get(card)
  if (cached) return cached
  const suit = card.slice(-1) as Suit
  const rank = card.slice(0, -1)
  const color = suit === 'H' || suit === 'D' || card === 'JR' ? ruby : ink
  const stock = '<rect width="200" height="280" fill="url(#paper)"/>'
  let art: string
  if (card === 'back') {
    art = back()
  } else if (card === 'JR' || card === 'JB') {
    art = joker(color)
  } else {
    if (!Object.hasOwn(suitPath, suit) || !/^(?:[AJQK2-9]|10)$/.test(rank)) throw new Error('Invalid card')
    const face = rank === 'A' ? ace(suit, color) : /[KQJ]/.test(rank) ? court(rank, suit) : suitField(Number(rank))
    art = `<defs><path id="pip" d="${suitPath[suit]}" fill="${color}"/></defs>` + index(rank, color) + face
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560" viewBox="0 0 200 280" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd">${pigments}${stock}${art}</svg>`
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  images.set(card, url)
  return url
}

// Eight-point geometry is repeated in the enamel, weave and corner ornaments.
const star = 'M0-24L7-17H17V-7L24 0L17 7V17H7L0 24L-7 17H-17V7L-24 0L-17-7V-17H-7Z'

/** A boom under lateen sails, on three waves. */
function boom(metal: string, shadow: string) {
  return path('M-29 6L-20 9H20L26 5H31L20 16H-18ZM-20 18Q-10 16 0 18T20 18V20Q9 22 0 20T-20 20Z', metal)
    + path('M-23-3L13-26L19 4Q0 0-24 6ZM-27 3L-15-17L-19-8ZM-8-16L-11-14L-12-19ZM6-18L8 9H5L3-16Z', metal)
    + path('M-27-2L16-29M4-22L6 7', 'none', metal, 1.7)
    + path('M-18 0L11-20L15 0Q4-3-18 3Z', 'none', shadow, 1.1)
    + path('M-14 13H16', 'none', shadow, 1.5)
}

function ace(suit: Suit, color: string) {
  const center = suit === 'C' ? 140 : suit === 'H' ? 133 : 144
  const motif = group('translate(100 140)', group('scale(2.73)', path(suitPath[suit], color, '#bf8c3b', 0.5) +
      group('scale(.89)', path(suitPath[suit], 'none', '#f9cf76', 0.43))))
  return twice('spark', group('translate(100 48)', path('M-5 0L0-11L5 0L0 11ZM-22 0L-10-2V2ZM22 0L10 2V-2Z', gold)
    + path('M-37 18Q-26 6-8 4Q-28 11-37 18M37 18Q26 6 8 4Q28 11 37 18', '#b78944')))
    + motif + group(`translate(100 ${center}) scale(${suit === 'C' ? 0.74 : 0.91})`, boom('#ffdc88', color))
}

function back() {
  const frame = '#f7cf7c'
  const base = `<defs>
    <radialGradient id="lacquer" r=".68">
      <stop stop-color="#b3293a"/><stop offset=".65" stop-color="#92192d"/><stop offset="1" stop-color="#60132a"/>
    </radialGradient>
    <pattern id="sadu" width="24" height="32" patternUnits="userSpaceOnUse" x="4" y="12">
      ${path('M12 0L24 16L12 32L0 16Z', '#83152c', '#c38151', 0.8)}
      ${path('M12 5L20 16L12 27L4 16Z', '#bb3140', '#420f25', 1.3)}
      ${path('M12 10L16 16L12 22L8 16ZM3 0L0 4V0ZM21 0H24V4ZM0 28L3 32H0ZM21 32L24 28V32Z', frame)}
      ${path('M12 13L14 16L12 19L10 16Z', '#60132a')}
    </pattern>
  </defs>
  <rect x="7" y="7" width="186" height="266" rx="6" fill="url(#lacquer)" stroke="#6c1329" stroke-width="1.5"/>
  <rect x="11" y="11" width="178" height="258" rx="3" fill="none" stroke="${gold}" stroke-width="1.35"/>
  <rect x="15" y="15" width="170" height="250" fill="none" stroke="${frame}" stroke-width=".65"/> `
  const weave = path('M39 19H161L181 39V241L161 261H39L19 241V39Z', 'url(#sadu)', gold, 2)
  const half = path('M19 33V19H33ZM167 19H181V33Z', gold)
    + path('M22 22L28 22L22 28ZM178 22H172L178 28Z', '#761128')
    + path('M23 79V41L41 23H159L177 41V79M25 85V43L43 25H157L175 43V85', 'none', '#ffdb93', 0.8)
    + path('M27 83L100 43L173 83L140 116H60Z', '#701027', gold, 2)
    + path('M36 84L100 49L164 84L138 110H62Z', '#931f32', frame, 0.8)
    + group('translate(100 38) scale(.55)', path(star, '#721127', frame, 2.7)
      + group('scale(.73)', path(star, gold)) + circle(0, 0, 7, '#a02135'))
    + group('translate(100 73) scale(.67)', path(star, gold) + group('scale(.71)', path(star, '#761128')) + circle(0,0,6,frame))
    + path('M50 82L58 76L66 82L58 88ZM134 82L142 76L150 82L142 88Z', gold)
  const rosette = group('translate(100 140)', group('scale(2.86)', path(star, '#4e1326', gold, 0.85)
    + group('scale(.91)', path(star, '#9f2335', frame, 0.32))
    + group('rotate(22.5) scale(.76)', path(star, '#5d1527', frame, 0.6)))
    + group('scale(.92)', repeat(8, i => group(`rotate(${45 * i})`,
      path('M0-65L6-53L0-44L-6-53ZM17-41L8-51L9-62L14-55L14-51L17-54L21-53Z', gold)
      + path('M0-60L3-53L0-49L-3-53Z', '#6b1428')
      + path('M0-43L11-27L0 0L-11-27Z', '#a62230', frame, 1.6)
      + path('M0-38L6-26L0-17L-6-26Z', frame)
      + circle(0, -27, 3, '#6e1528'))))
    + path(star, '#6d1027', gold, 2)
    + group('rotate(22.5) scale(.68)', path(star, gold))
    + circle(0, 0, 8, '#8b1b2f', frame, 1.6) + circle(0, 0, 4, gold))
  return base + weave + twice('frieze', half) + rosette
}

function royalFace(rank: string) {
  const king = rank === 'K', queen = rank === 'Q'
  const outline = '#362231'
  const hair = queen ? '#4b2130' : ink
  const curls = queen
    ? path('M101 49C98 64 89 56 92 73S101 86 88 99Q101 99 106 92L125 104Q144 95 154 98C157 77 133 81 139 61S111 30 101 49Z', hair, outline, 2)
      + path('M102 54C84 75 112 78 94 95M133 66C133 90 149 78 149 94C139 92 128 95 128 79M127 70C124 84 134 87 126 94', 'none', gilt, 1.6)
    : path('M100 51Q98 56 92 62L98 62L93 72L125 88L128 97Q133 89 137 92Q144 95 148 90Q139 86 140 81L147 85Q135 67 139 55Q111 36 100 51Z', hair, outline, 2)
      + path('M134 60Q133 69 140 79M133 73Q132 86 142 88M132 83Q130 89 136 89', 'none', gilt, 1.4)
  const features =
    path('M104 47Q98 55 98 63L100 67L94 73L99 75L100 81Q99 89 106 89H114V97L128 90L126 78C138 75 135 63 128 66L126 50Z', skin, outline, 1.8)
    + path('M100 75L103 74M112 88L120 85L114 94ZM127 71Q131 66 131 71L128 75M121 74L111 76L117 72L120 73Z', '#df8c65')
    + path('M102 62Q111 56 117 64Q111 61 102 64ZM102 67Q108 63 114 67Q108 66 102 69ZM119 67L114 69L118 67Z', outline, outline, 0.6)
    + circle(106, 67.5, 2.2, outline)
    + path('M103 71Q108 72 112 69M98 74L102 74', 'none', outline, 0.9)
    + path('M100 79L107 78L110 79L103 82Z', wine, wine, 0.7)
    + path('M119 50Q117 60 128 69L134 56Z', hair, outline, 1.7)
    + path('M122 55Q123 59 128 63', 'none', gilt, 1.5)
  const beard = path('M98 81Q95 87 92 88Q96 90 98 89Q97 95 92 99Q98 99 101 96Q101 101 94 106Q102 109 108 104Q108 108 103 111Q124 108 128 87L125 72Q122 79 117 80L111 79Q108 84 98 81Z', ink, outline, 1.8)
    + path('M103 75Q97 74 92 80Q96 81 103 78Q111 84 119 80Q113 80 108 76Z', ink, ink, 1.5)
    + path('M101 86Q103 93 98 95M106 86Q109 96 101 101M111 86Q113 96 105 103M115 85Q119 95 111 104M123 82Q122 94 118 97', 'none', '#ddad68', 1.3)
  const jewels = circle(128, 77, 3.5, gold, outline, 1)
    + path('M128 80L132 85L128 90L124 85Z', '#00a6a3', outline, 1.3)
    + path('M101 58Q110 53 119 55L112 57L110 61L107 57Z', wine, '#c7943b')
    + path('M121 96L116 99L124 103L133 96L127 92Z', gold, ink, 1.2)
  return curls + features + (king ? beard : queen ? jewels : '')
}

function headpiece(rank: string, robe: string) {
  const regal = rank !== 'J'
  const band = path('M96 48Q118 41 139 51L137 59Q116 50 96 56Z', gold, ink, 2)
    + repeat(5, i => circle(100 + i * 8, [51, 50, 49.5, 50, 52][i], 2, i % 2 ? ink : robe, ink, 0.8))
  const cap = path('M96 52C67 29 105 21 122 32Q140 33 141 54Q117 45 96 52Z', robe, ink, 2)
    + path('M95 46Q93 27 121 33Q102 34 101 45ZM105 45Q106 32 123 35Q112 36 110 44Z', gold)
    + path('M131 48Q146 17 171 24Q163 27 163 35L153 35L156 38Q148 46 131 48Z', cream, ink, 2)
    + path('M134 46L158 29M145 38L145 33M150 34L150 30M145 38L151 38', 'none', ink, 1)
    + circle(134, 48, 5, gold, ink, 1.3)
  const crown = path('M96 48L91 29L102 39L105 25L115 37L122 21L127 37L142 28L138 53Q117 44 96 48Z', gold, ink, 2)
    + path('M96 37L99 44L105 43L108 35L115 43L121 30L126 44L136 37L134 46Q112 41 98 46Z', robe, ink, 0.95)
    + repeat(4, i => circle([91, 105, 122, 142][i], [29, 25, 21, 28][i], 3, gilt, ink, 1.3))
  const circlet = path('M95 50L90 38Q102 46 102 31L110 37L117 23L125 37L133 31Q129 47 142 36L138 55Z', gold, ink, 1.8)
    + path('M113 38L117 29L121 38L117 44Z', '#179497', ink, 1.6)
    + circle(117, 23, 3.5, wine, ink, 1.4)
    + circle(104, 37, 3.7, cream, ink, 1.2) + circle(131, 38, 3.7, cream, ink, 1.2)
  return (regal ? rank === 'K' ? crown : circlet : cap) + band
}

function emblem(rank: string, robe: string) {
  const sword = path('M66 98V41L73 24L80 41V98Z', cream, ink, 2)
    + path('M73 30L78 42V94H73Z', '#8ba6a4')
    + path('M73 40V88', 'none', ink, 1.7)
    + path('M64 93L73 96L84 91L88 99L77 102V118H68V102L59 99L61 91Z', gold, ink, 2)
    + circle(73, 97, 4.4, wine, ink, 1.4)
    + path('M68 106L77 109L68 112L77 115', 'none', ink, 1.4)
  const scepter = path('M70 50H76V122H70Z', gold, ink, 2)
    + path('M58 50L69 47L73 24L77 47L87 50L73 69Z', gold, ink, 2)
    + path('M66 51L73 40L80 51L73 60Z', robe, ink, 1.5)
    + path('M66 67H80V73H66ZM67 79H79V84H67Z', gold, ink, 1.6)
    + circle(73, 51, 2, cream)
  const flower = path('M74 112Q78 75 73 49M75 74L65 66M74 91L85 80', 'none', ink, 3)
    + path('M74 79Q58 78 59 58Q73 57 74 79M75 91Q78 73 90 73Q90 86 75 91', blue, ink, 1.8)
    + group('translate(73 44)', repeat(6, i => group(`rotate(${60 * i})`, path('M0 0Q-13-13 0-18Q13-13 0 0', wine, ink, 1.45)))
      + circle(0, 0, 9, gold, ink, 1.4) + circle(0, 0, 4, ruby, ink, 1.4))
  const grip = path('M63 123Q61 114 66 110L65 106Q65 103 69 104L80 107Q84 109 80 112Q83 114 79 117Q81 121 77 122L74 125Z', skin, ink, 1.8)
    + path('M69 109L80 112M69 114L79 117M68 119L77 122', 'none', ink, 1.4)
  return (rank === 'K' ? sword : rank === 'Q' ? flower : scepter) + grip
}

function court(rank: string, suit: Suit) {
  const robe = { H: ruby, D: wine, C: blue, S: ink }[suit]
  const trim = robe === wine || robe === ruby ? blue : ruby
  const panel = path('M15 140V118H56V14H184V140Z', gilt, ink, 2)
    + path('M19 140V122H60V18H180V140Z', '#ffefbc', ink, 1.2)
    + path('M173 20H146V54H173ZM60 85L91 68L88 30L83 19H60Z', cream)
    + path('M158 20L178 40M178 20L158 40M63 84L89 58M84 22L60 46', 'none', gilt, 1.5)
    + pip(160, rank === 'J' ? 54 : 43, 0.7)
  const coat = path('M86 98L114 86L140 83L156 87L175 100L180 116V140H21Q27 123 43 122L62 123Z', robe, ink, 2)
    + path('M134 87L138 77Q154 79 173 68L160 90L146 102L113 100L105 124L83 115L79 92L91 87Z', gold, ink, 2)
    + path('M136 89L143 82Q156 82 166 76L158 87L146 94Z', trim, ink, 1.25)
    + path('M135 105Q150 85 160 92L178 107L169 127Z', trim, ink, 2)
    + path('M34 132Q53 112 66 118L84 123L75 140H42Z', trim, ink, 2)
    + path('M45 123Q52 122 57 137M51 120Q58 119 63 136M151 108L162 98M157 111L171 105M163 117L175 113', 'none', gilt, 3)
  const edging = path('M122 132L150 120L155 130L174 122M77 97L91 100L87 112', 'none', gilt, 1.6)
    + path('M122 137L149 125L154 135L176 126M78 101L86 103L84 112', 'none', gilt, 1.2)
    + circle(141, 134, 3.4, gilt, ink, 1.2)
    + group('translate(96 101) scale(.24)', path(star, robe, ink, 3))
  const sash = path('M39 140L145 95L157 109L84 140Z', gold, ink, 2)
    + path('M48 140L144 99L151 108L76 140Z', ink, ink, 1.5)
    + group('translate(66 138) rotate(-23)', repeat(7, i => {
      const x = i * 14
      return path(`M${x} 0l6-5l6 5l-6 5Z`, i % 2 ? trim : gilt)
    }))
  const head = royalFace(rank)
  const figure = (suit === 'D' || suit === 'C' ? group('translate(232 0) scale(-1 1)', head) : head)
    + headpiece(rank, robe)
  const medallion = group('translate(100 140)', path(star, gold, ink, 2)
    + circle(0, 0, 14, cream, ink, 1.5) + pip(0, 0, 0.51))
  return twice('portrait', panel + coat + edging + figure + emblem(rank, robe) + sash) + medallion
}

function joker(color: string) {
  const accent = color === ink ? blue : wine
  const light = color === ink ? '#388585' : '#ea3944'
  const dark = color === ink ? '#11141c' : '#761327'
  const lettering = repeat(5, i => group(`translate(24 ${26 + i * 25}) scale(.52 .46)`, path(letters['JOKER'[i]], color)))
  // Different finials and directions also distinguish the jokers without color.
  const badge = group('translate(24 157) scale(.55)', color === ink
    ? path(star, ink) + circle(0, 0, 9, gold)
    : path('M0-25L21 0L0 25L-21 0Z', ruby) + path('M0-12L9 0L0 12L-9 0Z', gold))
  const rim = path('M100 24L162 107V170L100 256L38 172V109Z', '#f9e7be', gold, 2)
    + path('M100 30L157 109V169L100 249L43 171V110Z', cream, color, 1.6)
    + path('M100 46L152 115V166L100 237L48 166V115Z', gold)
    + path('M100 56L148 119V161L100 227L52 161V119Z', color)
    + twice('star', group('translate(100 24) scale(.54)', path(star, gold) + circle(0, 0, 9, color)))
  const bell = (x: number, y: number) => circle(x, y, 7, gold, ink, 1.8)
    + circle(x-2, y-2, 2, cream)
    + path(`M${x-4} ${y+3}l8-2l-2 3l-4 1Z`, ink)
  const hat =
    path('M71 114Q37 98 51 60Q53 84 81 72Q86 40 139 42Q110 51 116 72Q162 37 174 90Q167 73 142 100L131 118Q102 101 71 119Z', color, ink, 2.6)
    + path('M57 92Q73 97 95 73L83 92L68 103ZM85 71Q98 50 121 48Q103 56 101 84ZM117 83Q143 57 164 72Q148 66 128 96Z', light)
    + path('M68 104Q47 88 51 61M72 98Q80 55 122 46M107 89Q132 53 164 71', 'none', gilt, 2.1)
    + path('M82 74Q94 72 108 87L117 71Q114 88 123 95L105 89Z', dark, ink, 1.4)
    + path('M64 108Q93 75 138 95L138 107Q93 87 65 122Z', gold, ink, 2)
    + group('translate(72 108) rotate(-12)', repeat(5, i => circle(i * 15, [0, -6, -7.5, -5, 0][i], 3, color, ink, 1)))
    + bell(51, 60) + bell(139, 42) + bell(174, 90)
  const frill = path('M79 147L43 131L56 172L28 199L77 196L82 227L110 201L138 206L135 176L157 153L117 150Z', color, ink, 2.5)
    + path('M78 155L49 139L69 174L38 194L84 183L85 217L106 184L133 199L127 164L149 156L102 158Z', light, gilt, 2)
    + path('M76 176L91 194L110 174L123 187L121 156L141 140L114 138L82 142L53 127L72 155L51 160Z', cream, ink, 2)
    + path('M84 151L66 141L81 159L66 162L88 170L93 183L107 162L117 175L117 152L129 144L106 155Z', gold, ink, 1.7)
    + bell(43, 131) + bell(28, 199) + bell(82, 227) + bell(138, 206) + bell(157, 153)
  const face = group('rotate(-9 100 136)',
    path('M68 110Q100 79 132 109L128 136Q122 157 101 169Q79 163 71 138Z', '#fff5df', ink, 2.5)
    + path('M74 134Q85 154 104 163Q76 163 74 134M119 100L127 104L124 130L117 144L115 133Z', '#e5b98c')
    + path('M76 134L67 110Q85 112 100 121Q118 111 133 109L125 135L113 131L100 137L89 131Z', color, ink, 2.2)
    + path('M78 117L96 124Q84 134 78 117ZM123 117L105 124Q117 134 123 117Z', cream, gilt, 1)
    + path('M76 108Q88 99 95 116Q87 109 76 108M123 107Q110 100 106 116Q112 109 123 107', ink)
    + path('M99 125L93 136L101 139L106 136', '#fcdfac', ink, 1.6)
    + path('M80 135Q101 151 120 134Q104 167 80 135Z', accent, ink, 1.8)
    + path('M86 141Q102 150 114 141Q101 155 86 141Z', cream)
    + path('M98 158L105 158L102 163Z', accent))
  const jester = frill + face + hat
  return twice('index', lettering + badge) + rim
    + (color === ink ? group('rotate(18 100 140) translate(196 5.6) scale(-.96 .96)', jester) : jester)
}
