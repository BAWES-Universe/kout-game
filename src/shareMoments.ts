import { mode, t } from './design'
import { optionsBid } from './hud'
import { rankTitle } from './medals'
import { deficit, momentTitle, type Moment } from './moment'
import type { Snapshot } from './session'
import { showPrints } from './shareCard'
import type { Print } from './sharePrint'

export function openMoment(s: Snapshot, kind: Moment, levelUp = false) {
  const v = s.view
  const deal = v.history.at(-1)
  if (!deal || (v.phase !== 'round' && v.phase !== 'end')) return
  const ours = v.seat % 2
  const win = (v.winner ?? deal.team) === ours
  const { name, avatar } = s.players[v.seat]
  const subject = { name, avatar }
  let result = t('Deal ', 'التوزيعة ') + deal.round
  if (kind === 'comeback') {
    const gap = deficit(s)
    result = t(`From ${gap} behind`, `كانوا سابقينا بـ${gap}`)
  } else if (v.phase === 'end') {
    result = t('Final score', 'النتيجة النهائية')
  } else if (deal.points) {
    result = t(
      `+${deal.points} ${win ? 'for us' : 'for them'}`,
      `\u2066+${deal.points}\u2069 ${win ? 'لنا' : 'لهم'}`,
    )
  }
  const prints: Print[] = [
    {
      type: 'moment',
      subject,
      headline: momentTitle(kind, win, optionsBid(v, deal.bid)),
      label: mode(v.options) + '   ·   ' + result,
      kind,
      scores: [v.scores[ours], v.scores[1 - ours]],
      teams: [ours, 1 - ours].map((side) => s.players.filter((_, i) => i % 2 === side).map((p) => p.avatar)),
    },
  ]
  const r = s.reward
  if (r && r.level > r.previousLevel) {
    const rank = rankTitle(r.level)
    const promoted = rank !== rankTitle(r.previousLevel)
    prints.push({
      type: 'level',
      subject,
      headline: promoted ? rank : t('Level up!', 'مستوى يديد!'),
      label: promoted ? t('New rank!', 'ترقّيت!') : rank,
      level: r.level,
      previous: r.previousLevel,
    })
  }
  return showPrints(prints, levelUp && prints.length > 1 ? 1 : 0)
}
