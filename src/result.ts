import { awardLine } from './career'
import { icon, pip, portrait, reduced, seatName, t, team } from './design'
import { insignia, type Mark } from './insignia'
import type { Result, View } from './game/rules'
import type { Snapshot } from './session'
import './result.css'

function outcome(v: View, r: Result): Mark {
  if (r.maker < 0) return 'pass'
  if (v.reason === 'kout') return 'kout'
  if (r.bid === 9 && r.made) return 'bawan'
  return v.phase === 'end' ? 'finish' : 'round'
}
function headline(mark: Mark, win: boolean, r: Result) {
  if (mark === 'pass') return t('Everyone passed', 'الكل طاف')
  if (mark === 'kout') return win ? t('A shutout!', 'كوت!') : t('Shut out!', 'كوت علينا!')
  if (mark === 'bawan') return win ? t('All nine!', 'باون!') : t('They took all nine', 'باون علينا!')
  if (mark === 'finish') return win ? t('What a win!', 'كفو! فزنا!') : t('They beat us', 'خسرنا هالمرّة')
  if (r.made) return win ? t('We made it!', 'يبنا طلبنا!') : t('They made it', 'يابوا طلبهم')
  return win ? t('We stopped them!', 'كسرنا طلبهم!') : t('We fell short', 'كسروا طلبنا')
}
function reason(v: View, r: Result, win: boolean) {
  if (v.reason === 'kout')
    return win
      ? t('They didn’t score a single point', 'ما عطيناهم ولا نقطة')
      : t('We didn’t score a point', 'ولا نقطة لنا')
  if (v.reason === 'bawan')
    return r.round === 1
      ? t('First deal, instant win', 'من أول توزيعة، خلصت اللعبة')
      : t('All nine wins the game', 'باون يخلّص اللعبة')
  if (!r.bid) return t('No points. New dealer.', 'ماكو نقاط، نوزّع من يديد')
  if (r.made)
    return r.bid === 9
      ? t('All nine are worth 36', 'تسع لمّات، ست وثلاثين نقطة')
      : v.options.old && r.bid === 8
        ? t('All eight are worth 31', 'الثمان لمّات بـ٣١ نقطة')
        : t(`Made the call for ${r.points} points`, win ? 'خذينا نقاط الطلب' : 'خذوا نقاط الطلب')
  if (r.malzoom && r.bid === 5) return t(`Forced five costs ${r.points}`, `ملزوم، تنحسب ${r.points}`)
  return r.points === 2 * r.bid
    ? t('Fell short. Double points!', 'انكسر الطلب، تنحسب دبل!')
    : t('Fell short', 'انكسر الطلب')
}

export function celebration(s: Snapshot) {
  const v = s.view,
    r = v.history.at(-1)!,
    ours = v.seat % 2,
    win = r.team === ours
  const end = v.phase === 'end'
  const mark = outcome(v, r)
  const score = (side: number) => {
    const teamPortraits = s.players
      .filter((_, i) => i % 2 === side)
      .map((p) => portrait(p.avatar))
      .join('')
    return `<div class="result-team ${side === ours ? 'us' : 'them'} ${side === r.team ? 'earned' : ''}">
      <div class="collective">${teamPortraits}</div>
      <span>${team(side === ours)}</span>
      <b>${v.scores[side]}</b>
      ${side === r.team ? `<strong dir="ltr">+${r.points}</strong>` : ''}
    </div>`
  }
  const who = `<bdi>${r.maker < 0 ? '' : seatName(s, r.maker)}</bdi>`
  const ourCall = r.maker % 2 === ours
  const won = r.won[r.maker % 2]
  const called = r.maker === v.seat ? t('You called', 'طلبت') : t(`${who} called`, `طلب ${who}`)
  const took = ourCall ? t('We took', 'خذينا') : t('They took', 'خذوا')
  const bid =
    r.maker < 0
      ? ''
      : `<div class="summary-bid">${called} <b>${r.bid} ${pip(r.trump!)}</b> <i></i> ${took} <b>${won}</b></div>`
  const detail = reason(v, r, win)
  return `<div class="result ${win ? 'won' : 'lost'} ${mark}">
    <div class="result-hero">
      ${insignia(mark)}
      <div class="result-eyebrow">${end ? t('Final score', 'النتيجة النهائية') : t('Deal ', 'توزيعة ') + r.round}</div>
      <h1>${headline(mark, win, r)}</h1>
    </div>
    <div class="result-board">
      <div class="result-score">${score(ours)}<span>–</span>${score(1 - ours)}</div>
      <div class="result-story">${bid}<div>${detail}</div></div>
      ${awardLine(s)}
      <div class="result-buttons">
        <button class="gold" data-do="${end ? 'again' : 'next'}">${end ? t('Play again', 'نلعب مرّة ثانية') : t('Next deal', 'وزّع')}${icon('ArrowRight')}</button>
        <div>
          <button data-do="scores">${icon('History')}${t('Details', 'التفاصيل')}</button>
          ${end ? `<button data-do="home">${icon('House')}${t('Home', 'الرئيسية')}</button>` : ''}
        </div>
      </div>
    </div>
  </div>`
}

export function showTally(root: HTMLElement, v: View) {
  const number = root.querySelector('.result-team.earned b')
  if (!number || reduced()) return
  const r = v.history.at(-1)!
  const start = performance.now() + 320
  const step = (time: number) => {
    if (!number.isConnected) return
    const elapsed = Math.max(0, Math.min(1, (time - start) / 600))
    number.textContent = String(v.scores[r.team] - Math.round((1 - elapsed) ** 2 * r.points))
    if (elapsed < 1) requestAnimationFrame(step)
  }
  step(start)
}
