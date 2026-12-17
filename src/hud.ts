import { bidName, icon, pip, seatName, suitName, t, team } from './design'
import { dailyDeals, dailyWinPoints, levelSize } from './game/progress'
import { callPoints, handTarget, type Suit, type View } from './game/rules'
import { badge, rankTitle } from './medals'
import type { Snapshot } from './session'
import './hud.css'

export function optionsBid(v: View, bid: number) {
  return v.options.old && bid === 8 ? t('Kout', 'كوت') : bidName(bid)
}

// A printed name travels with every inline pip, including in text-only readers.
export function suitLabel(s: Suit) {
  return `<bdi class="suit-label">${pip(s)}${suitName(s)}</bdi>`
}

const cards = `<svg class="stack" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6">
  <path d="M7 19 4 20 1 6 11 3l.4 2"/><rect x="9" y="5" width="12" height="16" rx="2" transform="rotate(9 15 13)"/>
  <path d="m15.5 9 2.5 4.5-3.5 3.5-2.5-4.5Z" stroke="none" fill="currentColor"/></svg>`

export function scorePanel(s: Snapshot, took: number) {
  const v = s.view
  const { bid, maker, options, scores, seat, trump, won } = v
  const ours = seat % 2
  const goal = options.target
  const finished = v.phase === 'round' || v.phase === 'end'
  const result = finished ? v.history.at(-1) : null
  const teams = [ours, 1 - ours].map((side) => {
    const name = team(side === ours)
    const points = result ? (result.team === side ? result.points : 0) : callPoints(v, maker % 2 === side)
    const needed = handTarget(v, side)
    const count = won[side]
    const total = scores[side]
    const color = side === ours ? 'us' : 'them'
    const hands = t(
      `${count} of ${needed} ${needed === 1 ? 'hand' : 'hands'}`,
      `${count} من ${needed} ${needed === 1 ? 'لمّة' : 'لمّات'}`,
    )
    const stake = t(`${points} points`, `${points} ${points > 10 ? 'نقطة' : 'نقاط'}`)
    const detail = finished ? `${hands} · +${stake}` : t(`${hands} for ${stake}`, `${hands} عشان ${stake}`)
    const progress = Math.min(100, (total * 100) / goal)
    return {
      label: `${name} ${total}${bid ? ' · ' + detail : ''}`,
      score: `<span class="total ${color}" style="--reach:${progress}%">
        <span><i class="gem"></i>${name}</span><b class="${total > 99 ? 'long-score' : ''}">${total}</b>
      </span>`,
      hands: `<span class="wing ${color} ${took === side ? 'just-took' : ''}">
        <span class="hand-goal">${cards}<bdi dir="ltr"><b>${count}</b><i>/</i>${needed}</bdi></span>
        ${points ? `<bdi class="stake" dir="ltr">+${points}</bdi>` : ''}
      </span>`,
    }
  })
  const caller = maker % 2 === ours ? 'us' : 'them'
  const callName = v.malzoom && bid === 5 ? t('Malzoom', 'ملزوم') : optionsBid(v, bid)
  const named = callName !== String(bid)
  const hokom = trump ? suitName(trump) : ''
  const player = bid ? seatName(s, maker) : ''
  const bidLabel = bid ? [player, callName, hokom].filter(Boolean).join(' · ') : ''
  const deal = t(`Deal ${v.round}`, `توزيعة ${v.round}`)
  const call = bid
    ? `${teams[0].hands}
      <span class="contract ${caller}" title="${bidLabel}">
        ${trump ? '' : `<bdi class="caller">${player}</bdi>`}
        <b>${bid}</b>
        ${named ? `<span class="call-name">${callName}</span>` : ''}
        ${trump ? pip(trump) + `<span class="hokom">${hokom}</span>` : ''}
      </span>
      ${teams[1].hands}`
    : `<span class="open-deal">${cards}${deal}</span>`
  const race = t(`Goal ${goal}`, `الهدف ${goal}`)
  const label = [race, teams[0].label, teams[1].label, deal, bidLabel].filter(Boolean).join(' · ')
  return `<button class="scores" data-do="scores" aria-label="${label}" title="${t('Score', 'النتيجة')}">
    <span class="match-score">
      ${teams[0].score}<span class="finish-line">${icon('Trophy')}${goal}</span>${teams[1].score}
    </span>
    <span class="deal-score">${call}</span>
  </button>`
}

// Preserve the medal's gradient IDs and keyboard focus between network updates.
let medal: { level: number; html: string } | undefined
export function tableRank(s: Snapshot) {
  if (!s.progress) return ''
  const { xp, level, points, remaining, scoring } = s.progress
  if (medal?.level !== level) medal = { level, html: badge(level) }
  const title = rankTitle(level)
  const progress = ((xp % levelSize) * 100) / levelSize
  const today = t(
    `${remaining} of ${dailyDeals} scoring deals left today`,
    `باقي لك ${remaining} من ${dailyDeals} فرص اليوم`,
  )
  const scoringNow = s.ranked && scoring
  const stakes = scoringNow
    ? t(
        `Win this deal for ${dailyWinPoints} ranking points`,
        `إذا فزت بهالتوزيعة لك ${dailyWinPoints} نقاط بالترتيب`,
      )
    : ''
  const profile = t(
    `${title} · Level ${level} · ${xp} XP · ${points} ranked points`,
    `${title} · مستوى ${level} · ${xp} خبرة · ${points} نقطة بالترتيب`,
  )
  const label = [profile, today, stakes].filter(Boolean).join(' · ')
  const bonus = scoringNow ? `${icon('Trophy')} <bdi dir="ltr">+${dailyWinPoints}</bdi>` : ''
  const status = s.ranked
    ? bonus || (remaining ? t(`${remaining} left`, `باقي ${remaining}`) : t('Practice', 'تدريب'))
    : t(`${xp} XP`, `${xp} خبرة`)
  const pearls = s.ranked
    ? `<span class="attempts" aria-hidden="true">${Array.from({ length: dailyDeals }, (_, i) => `<i class="${i < remaining ? 'left-today' : ''}"></i>`).join('')}</span>`
    : ''
  return `<button data-do="career" class="info table-rank" aria-label="${label}" title="${label}">
    <span class="rank-ring" style="--xp:${progress}%">${medal.html}<b>${level}</b></span>
    <span class="rank-label"><strong>${title}</strong><small>${status}</small>${pearls}</span>
  </button>`
}
