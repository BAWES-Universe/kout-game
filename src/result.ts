import { audio } from './audio'
import { awardLine } from './career'
import { ar, icon, mode, pip, portrait, reduced, seatName, t, team, tool } from './design'
import { firstBidder, nextDealer, winner } from './game/rules'
import { insignia } from './insignia'
import { optionsBid } from './hud'
import { deficit, moment, momentTitle, scene } from './moment'
import { illuminate } from './sky'
import type { Snapshot } from './session'
import './result.css'

function story(s: Snapshot, win: boolean) {
  const v = s.view
  const r = v.history.at(-1)!
  if (r.maker < 0) return t('No points this deal', 'ماكو نقاط هالتوزيعة')
  const side = win ? t('for us', 'لنا') : t('for them', 'لهم')
  const who = `<bdi>${seatName(s, r.maker)}</bdi>`
  const called = r.maker === v.seat ? t('You called', 'طلبت') : t(`${who} called`, `طلب ${who}`)
  const taken = (r.made ? r.team : 1 - r.team) === v.seat % 2 ? t('We took', 'خذينا') : t('They took', 'خذوا')
  const bid = `<div class="summary-bid"><span>${called}</span><b>${optionsBid(v, r.bid)} ${pip(r.trump!)}</b><i></i>${taken} <b>${r.won[r.maker % 2]}</b></div>`
  const detail = () => {
    if (v.reason === 'bawan')
      return r.round === 1
        ? t('Bawan on the first deal wins the game', 'باون من أول توزيعة، خلصت اللعبة!')
        : t('Bawan wins the game', 'باون يخلّص اللعبة!')
    if (!r.made && r.points === r.bid * 2)
      return t(`Double ${side}`, `دبل ${side}`) + ` · <bdi dir="ltr">${r.bid} × 2 = ${r.points}</bdi>`
    const why = r.made
      ? r.bid === 9 || (v.options.old && r.bid === 8)
        ? optionsBid(v, r.bid)
        : t('Made it', win ? 'يبناه' : 'يابوه')
      : r.malzoom && r.bid === 5
        ? t('Malzoom', 'ملزوم')
        : t('Stopped', 'انكسر الطلب')
    return t(`${why} · ${r.points} points ${side}`, `${why} · ${r.points} ${side}`)
  }
  return `${bid}<div class="settlement ${win ? 'us' : 'them'}">${detail()}</div>`
}

export function celebration(s: Snapshot) {
  const v = s.view,
    r = v.history.at(-1)!,
    ours = v.seat % 2,
    win = r.team === ours
  const end = v.phase === 'end'
  const kind = moment(s)
  const title = momentTitle(kind, win, optionsBid(v, r.bid))
  const final = v.tricks.at(-1)
  const hero = final ? winner(final, v.trump!) : -1
  const level = s.reward && s.reward.level > s.reward.previousLevel
  const nextRole = (side: number) => {
    if (end) return ''
    const dealer = nextDealer(v)
    const deals = dealer % 2 === side
    const player = deals ? dealer : firstBidder(dealer, v.options.players)
    const role = deals ? t('Next dealer', 'التوزيع الياي') : t('First call', 'أول طلب')
    return `<div class="next-role" data-role="${deals ? 'dealer' : 'first'}" data-seat="${player}">
      <span>${role}</span><bdi>${seatName(s, player)}</bdi>
    </div>`
  }
  const score = (side: number) => {
    const portraits = s.players
      .map((p, i) =>
        i % 2 === side ? `<span class="cast${i === hero ? ' star' : ''}">${portrait(p.avatar)}</span>` : '',
      )
      .join('')
    return `<div class="result-team ${side === ours ? 'us' : 'them'} ${side === r.team ? 'earned' : ''}">
      <div class="collective">${portraits}</div>
      <span>${team(side === ours)}${side === r.team ? ` <strong dir="ltr">+${r.points}</strong>` : ''}</span>
      <b>${v.scores[side]}</b>
      ${nextRole(side)}
    </div>`
  }
  const label =
    kind === 'comeback'
      ? t(`From ${deficit(s)} behind`, `عقب ما سبقونا بـ ${deficit(s)}`)
      : end
        ? win
          ? t(kind === 'win' ? 'Final score' : 'Our match!', 'اللعبة لنا')
          : t('Their match', 'اللعبة لهم')
        : kind === 'pass'
          ? t('Deal again', 'نوزّع من يديد')
          : win
            ? t('Our deal', 'هالتوزيعة لنا')
            : t('Their deal', 'هالتوزيعة لهم')
  const award = awardLine(s)
  return `<div class="result ${win ? 'won' : 'lost'} ${kind}" data-moment="${kind}">
      <div class="result-hero">
        <img class="vista" alt="" src="${import.meta.env.BASE_URL}art/qaffal/${scene(kind)}.webp" fetchpriority="high">
        <canvas aria-hidden="true"></canvas>
        <div class="legend">
          <h1 class="${title.length > (ar ? 10 : 13) ? 'long' : ''}">${title}</h1>
          <div class="result-eyebrow"><i></i>${label}<i></i></div>
        </div>
      </div>
      <div class="result-board">
        <div class="result-ribbon">${insignia(kind === 'kout' || kind === 'bawan' || kind === 'pass' ? kind : end ? 'finish' : 'round')}</div>
        <div class="result-score">${score(ours)}<span class="versus" aria-hidden="true"><i></i></span>${score(1 - ours)}</div>
        <div class="result-story">${story(s, win)}</div>
        ${award ? `<div class="claim">${award}${level ? tool('share-level', 'Share2', t('Share level', 'شارك مستواك')) : ''}</div>` : ''}
        <div class="result-buttons">
          <button class="gold" data-do="${end ? 'again' : 'next'}">${end ? t('Play again', 'نلعب مرّة ثانية') : t('Next deal', 'وزّع')}${icon('ArrowRight')}</button>
          ${kind !== 'pass' ? `<button class="send-result" data-do="share-moment">${icon('Share2')}${t('Share', 'شارك')}</button>` : ''}
        </div>
        <div class="result-links">
          <button data-do="home">${icon('House')}${t('Home', 'الرئيسية')}</button>
          <button data-do="scores">${icon('History')}${t('Score', 'النتيجة')}</button>
          <button data-do="replay-moment">${icon('RotateCcw')}${t('Replay', 'إعادة')}</button>
        </div>
      </div>
      <div class="result-tools">
        ${tool('menu', 'Menu', t('Settings', 'الإعدادات'))}
        <span>${mode(v.options)} · ${t('Deal ', 'توزيعة ') + v.round}</span>
        ${tool('sound', audio.enabled ? 'Volume2' : 'VolumeX', audio.enabled ? t('Mute', 'سكّر الصوت') : t('Sound on', 'شغّل الصوت'))}
      </div>
    </div>`
}

// Enter once on settlement. Reactions and presence changes must not restart the show.
export function showTally(root: HTMLElement, s: Snapshot) {
  const stage = root.querySelector<HTMLElement>('.result')!
  const kind = moment(s)
  const number = stage.querySelector('.result-team.earned b')
  if (reduced()) return
  illuminate(stage.querySelector('canvas')!, kind)
  if (!number) return
  const v = s.view,
    r = v.history.at(-1)!
  const start = performance.now() + 330
  const step = (time: number) => {
    if (!number.isConnected) return
    const u = reduced() || document.hidden ? 1 : Math.max(0, Math.min(1, (time - start) / 615))
    number.textContent = String(v.scores[r.team] - Math.round((1 - u) ** 3 * r.points))
    if (u < 1) requestAnimationFrame(step)
  }
  step(start)
}

export function soundResult(s: Snapshot) {
  const v = s.view,
    r = v.history.at(-1)!
  const kind = moment(s)
  const won = r.team === v.seat % 2
  const final = v.tricks.at(-1)
  const lead = final ? winner(final, v.trump!) : v.seat
  const voice =
    kind === 'loss' ? (v.seat + 2) % v.options.players : kind === 'bawan' || kind === 'big' ? r.maker : lead
  const pan = 0.62 * Math.sin(((voice - v.seat) * Math.PI * 2) / v.options.players)
  audio.moment(kind, won, s.players[voice].avatar, pan)
  if (r.points) audio.play('count', 0, 0.34)
  const reward = s.reward
  if (reward && (reward.achievements.length || reward.level > reward.previousLevel))
    audio.play(reward.level > reward.previousLevel ? 'level' : 'award', 0, 1.42)
}
