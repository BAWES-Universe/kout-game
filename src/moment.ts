import { t } from './design'
import type { Snapshot } from './session'

export type Moment =
  'kout' | 'bawan' | 'comeback' | 'win' | 'loss' | 'big' | 'break' | 'made' | 'miss' | 'pass'

/** Public score history only. A comeback spans the match, not just the last deal. */
export function deficit(s: Snapshot) {
  const us = s.view.seat % 2
  return s.view.history.reduce((largest, { scores }) => Math.max(largest, scores[1 - us] - scores[us]), 0)
}

export function moment(s: Snapshot): Moment {
  const v = s.view
  const r = v.history.at(-1)
  if (!r || r.maker < 0) return 'pass'
  if (v.reason === 'kout') return 'kout'
  if (r.made && r.bid === 9) return 'bawan'
  if (v.phase === 'end') {
    if (r.team !== v.seat % 2) return 'loss'
    return deficit(s) >= 10 ? 'comeback' : 'win'
  }
  if (r.bid >= 7) return r.made ? 'big' : 'break'
  return r.made ? 'made' : 'miss'
}

export function scene(kind: Moment) {
  if (kind === 'kout' || kind === 'bawan') return kind
  return kind === 'loss' || kind === 'break' || kind === 'miss' ? 'loss' : 'win'
}

export function momentTitle(kind: Moment, win: boolean, bid: string) {
  switch (kind) {
    case 'kout':
      return win ? t('Kout!', 'كوت!') : t('Kout on us!', 'كوت علينا!')
    case 'bawan':
      return win ? t('Bawan!', 'باون!') : t('Their Bawan!', 'باون علينا!')
    case 'comeback':
      return win ? t('What a comeback!', 'قلبناها!') : t('They came back!', 'قلبوها علينا!')
    case 'win':
      return t('We won!', 'فزنا!')
    case 'loss':
      return t('Rematch?', 'نردّها؟')
    case 'pass':
      return t('Taf all round!', 'الكل طاف!')
    case 'break':
    case 'miss':
      return win
        ? t(`We broke their ${bid}!`, `كسرنا عليهم ${bid}!`)
        : t(`They broke our ${bid}!`, `كسروا علينا ${bid}!`)
    default:
      return win ? t(`We made ${bid}!`, `يبنا ${bid}!`) : t(`They made ${bid}!`, `يابوا ${bid}!`)
  }
}
