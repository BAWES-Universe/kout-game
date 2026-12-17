import { cardURL } from './cards'
import { t } from './design'
import type { Snapshot } from './session'
import './hamam.css'

// Mother-of-pearl, chased gold and the green neck of a rock pigeon.
// The two wings hinge separately around the shoulder.
const pigeon = `<svg viewBox="0 0 340 220" class="pigeon" aria-hidden="true">
  <defs>
    <linearGradient id="nacre" x2=".28" y2="1">
      <stop stop-color="#fff9dc"/><stop offset=".35" stop-color="white"/>
      <stop offset=".72" stop-color="#cce2db"/><stop offset="1" stop-color="#73949e"/>
    </linearGradient>
    <linearGradient id="plumage" x2=".25" y2="1">
      <stop stop-color="#fcffed"/><stop offset=".67" stop-color="#ffedbe"/><stop offset="1" stop-color="#d89743"/>
    </linearGradient>
    <linearGradient id="gorge" x2=".8" y2="1">
      <stop stop-color="#48d9be"/><stop offset=".52" stop-color="#177b76"/><stop offset="1" stop-color="#172f48"/>
    </linearGradient>
    <radialGradient id="sun">
      <stop stop-color="#fff4a3"/><stop offset=".65" stop-color="#f2a446"/><stop offset="1" stop-color="#bb6528"/>
    </radialGradient>
    <path id="glint" d="M0-12Q1-1 8 0Q1 1 0 12Q-1 1-8 0Q-1-1 0-12" fill="#fff5be"/>
  </defs>
  <g stroke="#f9cd78" fill="none">
    <circle cx="170" cy="116" r="79" stroke-width="1.6"/>
    <circle cx="170" cy="116" r="86" stroke-dasharray="1 5" stroke-width="2.5"/>
    <circle cx="170" cy="116" r="95" stroke-opacity=".6"/>
    <circle cx="170" cy="116" r="72" fill="url(#sun)" stroke-width="2"/>
    <g transform="translate(170 116)" stroke-width=".8" opacity=".75">
      ${Array.from({ length: 32 }, (_, i) => `<path transform="rotate(${i * 11.25})" d="M0-30L4-58L0-69L-4-58Z"/>`).join('')}
    </g>
  </g>
  <g class="glints">
    <use href="#glint" x="46" y="119"/><use href="#glint" x="280" y="143"/>
    <use href="#glint" x="222" y="22"/><use href="#glint" x="102" y="175"/>
  </g>
  <g class="flight" stroke-linecap="round" stroke-linejoin="round">
    <g class="far-wing" fill="url(#nacre)" stroke="#deb072" stroke-width="1.6">
      <path d="M169 134Q159 80 185 60Q214 48 264 8Q264 23 243 43L277 24Q272 42 244 58L266 51Q255 72 221 82L205 124Z"/>
      <path d="M184 95Q199 75 244 58M192 72L243 43" fill="none"/>
    </g>
    <g fill="url(#nacre)" stroke="#fcd589" stroke-width="1.8">
      <path d="M151 132Q124 150 54 148L66 162L55 166Q65 176 78 178L72 189Q91 191 109 183L105 196Q127 188 154 156Z"/>
      <path d="M133 148L66 162M139 151L78 178M143 154L109 183" fill="none" stroke="#849597"/>
      <path d="M111 150Q113 166 127 175L134 168Q122 162 120 148" fill="url(#gorge)"/>
      <path d="M256 87L288 102L252 103" fill="#d77939" stroke="#522a1b"/>
      <path d="M117 147C159 131 199 110 219 81C232 60 263 65 267 91L258 98C248 109 257 132 230 154Q195 184 117 147Z"/>
    </g>
    <path d="M192 108Q211 90 219 81Q216 113 255 107Q254 123 243 137Q205 138 192 108" fill="url(#gorge)"/>
    <path d="M209 94Q220 122 252 115M204 100Q211 124 248 126" fill="none" stroke="#ffd579" stroke-width="2"/>
    <path d="M224 117L231 111L237 121L229 128Z" fill="#a7302b" stroke="#ffdf92" stroke-width="2"/>
    <circle cx="248" cy="86" r="6" fill="#183335" stroke="#d98b3c" stroke-width="2.3"/>
    <circle cx="250" cy="84" r="1.9" fill="white"/>
    <g class="near-wing" stroke="#b77b37" stroke-width="1.4">
      <path d="M205 130C184 153 132 144 96 124Q107 124 117 118Q87 119 60 95L85 96Q53 90 32 59L65 70Q41 56 27 27L78 53Q62 39 51 9Q100 45 154 51C192 55 197 101 205 130Z" fill="url(#plumage)"/>
      <path d="M162 80Q116 74 78 53M161 96Q106 86 65 70M159 107Q115 103 85 96M166 121L117 118" fill="none"/>
      <path d="M200 127C159 132 124 111 110 85Q134 86 147 76L128 61Q182 62 200 127Z" fill="url(#gorge)"/>
      <path d="M200 127Q166 126 143 104L157 102Q140 93 138 85L153 86L144 69C177 74 192 99 200 127Z" fill="url(#nacre)"/>
      <path d="M198 126Q177 114 161 91Q179 95 198 126" fill="url(#plumage)"/>
    </g>
  </g>
</svg>`

export function hamam(call: NonNullable<Snapshot['hamam']>, old: boolean) {
  const why = call.yours
    ? t('You got all numbers!', 'ورقك كلّه أرقام!')
    : t('Someone got all numbers!', 'واحد منّا ورقه كلّه أرقام!')
  const size = old ? 8 : 9
  const fan = Array.from({ length: size }, (_, i) => {
    const offset = i - (size - 1) / 2
    return `<img src="${cardURL('back')}" alt="" style="--angle:${offset * 8}deg;--lag:${i * 31}ms">`
  })
  return `${pigeon}
    <div class="hamam-title">${t('Hamam!', 'حمام!')}${call.count > 1 ? `<bdi dir="ltr">×${call.count}</bdi>` : ''}</div>
    <div class="hamam-line">${why} ${t('Dealing again.', 'نوزّع من يديد.')}</div>
    <div class="hamam-fan" aria-hidden="true">${fan.join('')}</div>`
}
