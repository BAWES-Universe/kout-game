// Engraved dhow for a deal, nine pearls for a sweep, Kuwait Towers for a shutout.
export type Mark = 'kout' | 'bawan' | 'finish' | 'round' | 'pass'
const gold = 'url(#prize-metal)'
const pearl = 'url(#prize-pearl)'

function engraving(mark: Mark) {
  if (mark === 'bawan') {
    const shell = Array.from(
      { length: 9 },
      (_, i) => `
      <g transform="rotate(${(i - 4) * 16} 0 36)">
        <path d="M-3 34L-10 -17Q-9 -31 0 -31T10 -17L3 34Z" fill="${gold}" stroke="#8f5724"/>
        <path d="M0 30L-4 -16L0 -27L2 -16Z" fill="#83491d" opacity=".48"/>
        <circle cy="-42" r="5.4" fill="${pearl}" stroke="#a5692a" stroke-width="1.5"/>
      </g>`,
    ).join('')
    return `${shell}<path d="M0 60Q-16 45 -39 44L-37 29Q0 5 37 29L39 44Q16 45 0 60" fill="${gold}"/>
      <circle cy="18" r="27" fill="#925b26"/>
      <circle cy="16" r="25" fill="${pearl}"/>
      <path d="M-21 17Q-22 -3 -2 -5Q-18 1 -21 17M6 36Q14 34 19 24Q14 37 6 36" fill="#fff"/>`
  }
  if (mark === 'kout') {
    return `<path d="M-46 42L-40 -15L-34 42M-10 42L-2 -87L6 42M19 42L25 -62L32 42M-59 43Q-21 34 61 43L60 46H-57" fill="${gold}"/>
      ${[
        [-2, 4, 21],
        [-2, -40, 11],
        [25, 15, 15],
      ]
        .map(
          ([x, y, r]) =>
            `<g transform="translate(${x} ${y})">
        <circle r="${r}" fill="${gold}" stroke="#794319" stroke-width="1.5"/>
        <circle r="${r - 3}" fill="url(#prize-sky)"/>
        <path d="M${-r} 0Q0 6 ${r} 0M${1 - r} -5Q0 1 ${r - 1} -5" stroke="#ffdb87" stroke-width="2" fill="none"/>
        <circle cx="${-r / 3}" cy="${-r * 0.51}" r="${r * 0.12}" fill="#fff"/>
      </g>`,
        )
        .join('')}
      <path d="M-49 51Q-2 43 48 51Q-2 49 -49 51M-36 57Q0 48 36 57Q0 54 -36 57" fill="${gold}"/>`
  }
  return `<g fill="${gold}">
    <path d="M-2 -65L-2 28H2L1 -65M-44 -22L29 -64L31 -61L-42 -19Z"/>
    <path d="M-6 -40Q-44 -17 -50 14Q-28 8 -6 18Z"/>
    <path d="M5 -45Q42 -20 50 23Q32 14 5 17Z"/>
    <path d="M-65 13Q-13 28 70 22L39 42H-37Z" stroke="#ffd481"/>
    <path d="M-57 48Q-43 41 -31 45T-6 45T20 45T51 48Q32 46 19 49T-5 49T-31 49T-57 48M-37 55Q-24 50 -8 54T13 54T35 55Q15 54 12 57T-9 57T-37 55"/>
    <path d="M-6 -37Q-25 -21 -41 8Q-26 -14 -6 -26M5 -43Q30 -20 37 12Q22 -24 5 -29" fill="#fffadd"/>
    <path d="M-53 21Q-6 32 56 27L52 31Q-7 35 -49 25Z" fill="#864b20"/>
    <path d="M2 -64L25 -64L18 -59L25 -54L2 -54Z" fill="#f7a45a"/>
  </g>`
}

function ticks(n: number, draw: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 * i) / n})">${draw(i)}</g>`).join(
    '',
  )
}

export function insignia(mark: Mark) {
  const fins = ticks(
    16,
    () =>
      `<path d="M0 -108L11 -86L0 -80L-11 -86Z" fill="${gold}"/><path d="M0 -103L6 -89L0 -86L-6 -89Z" fill="#133337"/>`,
  )
  const spokes = ticks(72, (i) => `<path d="M-1 -86L1 -86L0 -${i % 2 ? 79 : 75}Z" fill="${gold}"/>`)
  const flare = ticks(
    28,
    (i) => `<path d="M0 -${i % 2 ? 126 : 156}L4 -92H-4Z" fill="#fcd27f" opacity=".45"/>`,
  )
  return `<svg class="insignia" viewBox="-136 -125 272 250" aria-hidden="true">
    <defs>
      <linearGradient id="prize-metal" x1="0" y1="0" x2=".45" y2="1">
        <stop stop-color="#b96920"/><stop offset=".19" stop-color="#fff3ba"/><stop offset=".43" stop-color="#edb55c"/><stop offset=".53" stop-color="#ffe6a4"/><stop offset=".84" stop-color="#b66b27"/><stop offset="1" stop-color="#ffdd90"/>
      </linearGradient>
      <radialGradient id="prize-sky" cx=".35" cy=".22" r=".86">
        <stop stop-color="var(--sky,#358d87)"/><stop offset=".74" stop-color="#10373b"/><stop offset="1" stop-color="#081c23"/>
      </radialGradient>
      <radialGradient id="prize-pearl" cx=".32" cy=".25" r=".81">
        <stop stop-color="white"/><stop offset=".28" stop-color="#fff9dc"/><stop offset=".46" stop-color="#cfe6df"/><stop offset=".74" stop-color="#94b6be"/><stop offset=".9" stop-color="#f7dbbd"/><stop offset="1" stop-color="#fffaed"/>
      </radialGradient>
    </defs>
    <g class="rays">${flare}</g>
    <g class="outer-dial">${fins}</g>
    <circle r="90" fill="#0c2225" stroke="${gold}" stroke-width="6"/>
    ${spokes}
    <circle r="72" fill="url(#prize-sky)" stroke="${gold}" stroke-width="4"/>
    <path fill="${pearl}" d="M-40 -50l2 8 7 2-7 2-2 8-2-8-7-2 7-2zM40 -50l2 8 7 2-7 2-2 8-2-8-7-2 7-2z"/>
    ${engraving(mark)}
    <path class="glint" fill="#fffcec" d="M57 -91L61 -66L78 -63L61 -60L57 -40L54 -60L37 -63L54 -66Z"/>
  </svg>`
}
