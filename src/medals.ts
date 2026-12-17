import { t } from './design'
import type { Achievement } from './game/progress'

// Kuwait's pearl-diving crew, from the apprentice to the skipper.
export const tiers = [
  { at: 1, role: ['Rudhaif', 'رضيف'], enamel: '#ac5835', motif: 'wheel' },
  { at: 3, role: ['Seib', 'سيب'], enamel: '#23857f', motif: 'anchor' },
  { at: 6, role: ['Ghais', 'غيص'], enamel: '#4673ba', motif: 'pearl' },
  { at: 10, role: ['Mijaddimi', 'مجدّمي'], enamel: '#9c457c', motif: 'dhow' },
  { at: 15, role: ['Nokhatha', 'نوخذة'], enamel: '#d89323', motif: 'compass' },
] as const

function tier(level: number) {
  return tiers.findLast((rank) => level >= rank.at) ?? tiers[0]
}
export function rankTitle(level: number) {
  const { role } = tier(level)
  return t(role[0], role[1])
}

// Give the transliterated names context without crowding the table.
export function rankStory(level: number) {
  const crew = {
    wheel: t('A Rudhaif learns the trade on a pearling dhow.', 'الرضيف يتعلّم شغل البحر من أهل الغوص.'),
    anchor: t('A Seib hauls the diver back to the surface.', 'السيب يسحب الغيص بالحبل لي سطح الماي.'),
    pearl: t('A Ghais dives for pearl oysters.', 'الغيص ينزل قاع البحر يدوّر المحار.'),
    dhow: t('The Mijaddimi is the captain’s right hand.', 'المجدّمي إيد النوخذة اليمين.'),
    compass: t('The Nokhatha leads the entire crew.', 'النوخذة راعي السفينة وقايد بحريّتها.'),
  }
  return crew[tier(level).motif]
}

export function badge(level: number) {
  const { motif, enamel } = tier(level)
  return emblem(motif, enamel)
}

const wheel = Array.from(
  { length: 8 },
  (_, i) => `<path transform="rotate(${i * 45} 50 50)" d="M50 25v20m0-17h.2" stroke-width="4"/>`,
).join('')

// These motifs use the same engraved brass blanks and coloured enamel as the
// five crew insignia. The text beside each medal carries its accessible name.
const motifs = {
  wheel: `<circle cx="50" cy="50" r="18" fill="none" stroke-width="4"/>${wheel}<circle cx="50" cy="50" r="5"/>`,
  anchor: `<path d="M50 40v30M38 43h24M29 53q2 13 21 18 18-4 21-18" fill="none" stroke-width="4"/><circle cx="50" cy="34" r="6" fill="none" stroke-width="4"/><path d="m27 50-3 10 11-4Zm46 0 3 10-11-4Z"/>`,
  pearl: `<path d="M50 67 27 51Q24 43 33 43Q31 33 40 36Q43 25 50 30Q57 25 60 36Q69 33 67 43Q76 43 73 51Z" opacity=".26"/>
    <path d="M50 67 27 51Q24 43 33 43Q31 33 40 36Q43 25 50 30Q57 25 60 36Q69 33 67 43Q76 43 73 51L50 67ZM33 43l17 24-10-31m10-6v36m10-30-10 31 17-24" fill="none"/>
    <path d="M27 56Q50 74 73 56Q64 80 50 70Q36 80 27 56"/>`,
  dhow: `<path d="M27 59Q48 65 74 57L65 69H37Z M47 29Q44 43 51 53L28 54Z M54 36Q65 42 71 51L57 54Z"/><path d="m48 25 7 35M29 72q7-4 14 0t14 0 13 0" fill="none"/>`,
  compass: `<path d="M50 24 55 42 70 30 58 45 76 50 58 55 70 70 55 58 50 76 45 58 30 70 42 55 24 50 42 45 30 30 45 42Z"/>`,
  crown: `<path d="M31 58 26 37 40 48 50 31 60 48 74 37 69 58ZM33 63H67L65 68H35Z"/><circle cx="50" cy="28" r="2"/><circle cx="25" cy="34" r="2"/><circle cx="75" cy="34" r="2"/>`,
  spade: `<path d="M50 28C45 36 29 42 29 53Q32 70 47 59L43 70H57L53 59Q68 70 71 53C71 42 55 36 50 28"/>`,
  falcon: `<path d="M47 52Q42 36 23 32L27 42 37 46 28 45 32 51 43 55 36 56 44 61 49 58 42 69H58L53 58 58 61 66 56 59 55 69 51 73 44 63 46 74 42 78 32Q58 37 54 50L52 40 57 39Q51 33 47 37L50 52Z" stroke-width="1"/>`,
  fire: `<path d="M50 72Q22 64 39 37Q40 45 45 46Q52 40 48 26Q64 38 60 47L66 41Q76 63 56 70Q63 60 51 49Q39 60 50 72Z" />`,
  finjan: `<path d="M31 37H51L58 43 60 49 73 39 68 51 58 55 58 59Q67 74 56 73H34Q23 71 32 59L34 51 31 47ZM31 32 40 26 42 22 46 26 54 32Z"/><path d="M30 43Q12 39 29 58" fill="none" stroke-width="3"/>`,
}
const awards: Record<Achievement, [keyof typeof motifs, string]> = {
  debut: ['dhow', '#207f8c'],
  win: ['crown', '#c27a24'],
  caller: ['spade', '#3c6689'],
  sweep: ['pearl', '#a95576'],
  kout: ['falcon', '#b44140'],
  streak: ['fire', '#e9692c'],
  circle: ['finjan', '#268069'],
  veteran: ['compass', '#655392'],
}
export function medal(award: Achievement) {
  return emblem(...awards[award])
}

// There is one reward slot on the table. Repainting a reaction must leave its
// SVG IDs unchanged, while other copies in the profile still get their own.
let displayed: { key: number | Achievement; svg: string } | undefined
export function rewardIcon(key: number | Achievement) {
  if (displayed?.key !== key) {
    displayed = { key, svg: typeof key === 'number' ? badge(key) : medal(key) }
  }
  return displayed.svg
}

let seq = 0
function emblem(motif: keyof typeof motifs, enamel: string) {
  // IDs must be document-unique when several icons share the same surface.
  const id = 'danah' + ++seq
  const gold = `url(#${id}g)`
  const pearl = `url(#${id}p)`
  return `<svg class="career-medal" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" aria-hidden="true">
  <defs>
    <linearGradient id="${id}g" x1=".15" y1="0" x2=".7" y2="1">
      <stop stop-color="#b66d29"/><stop offset=".23" stop-color="#ffebb0"/><stop offset=".37" stop-color="#d39642"/><stop offset=".55" stop-color="#fff7cc"/><stop offset=".76" stop-color="#d79946"/><stop offset=".91" stop-color="#87441b"/><stop offset="1" stop-color="#ffcf77"/>
    </linearGradient>
    <radialGradient id="${id}e" cx=".4" cy=".22" r=".86">
      <stop stop-color="${enamel}"/><stop offset=".52" stop-color="${enamel}"/><stop offset="1" stop-color="#03171c"/>
    </radialGradient>
    <radialGradient id="${id}p" cx=".34" cy=".22" r=".78">
      <stop stop-color="#fff"/><stop offset=".28" stop-color="#feebcb"/><stop offset=".63" stop-color="#b8c8ca"/><stop offset=".84" stop-color="#bca68f"/><stop offset="1" stop-color="#ffdfaa"/>
    </radialGradient>
  </defs>
  <path d="M50 2 65 13 84 16 87 35 98 50 87 65 84 84 65 87 50 98 35 87 16 84 13 65 2 50 13 35 16 16 35 13Z" fill="${gold}" stroke="#f9d488" stroke-width="1.6"/>
  <circle cx="50" cy="50" r="39" fill="#2c251a" stroke="#9b682f" stroke-width="2"/>
  <circle cx="50" cy="50" r="36.4" fill="none" stroke="${gold}" stroke-width="3.5" stroke-dasharray="2 2.08"/>
  <circle cx="50" cy="50" r="32" fill="url(#${id}e)" stroke="${gold}" stroke-width="3"/>
  <path d="M21 49Q22 25 48 20Q71 17 80 45Q69 32 48 40T21 49" fill="#fffae8" opacity=".14"/>
  <g stroke-linecap="round" stroke-linejoin="round" fill="${gold}" stroke="#ffd380" stroke-width="2">${motifs[motif]}</g>
  ${motif === 'pearl' ? `<circle cx="50" cy="54" r="10" fill="${pearl}" stroke="#7b532a"/>` : ''}
  ${motif === 'compass' || motif === 'crown' ? `<circle cx="50" cy="50" r="6" fill="${pearl}" stroke="#885322"/>` : ''}
  <g fill="${pearl}" stroke="#93612a"><circle cx="50" cy="8" r="3"/><circle cx="50" cy="92" r="3"/><circle cx="8" cy="50" r="3"/><circle cx="92" cy="50" r="3"/></g>
  </svg>`
}
