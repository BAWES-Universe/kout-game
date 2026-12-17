import {
  $,
  ar,
  bidName,
  cardName,
  icon,
  mode,
  phrase,
  pip,
  portrait,
  reduced,
  seatName,
  suitName,
  t,
  team,
  tool,
} from './design'
import { hint, lesson } from './lesson'
import { celebration, showTally } from './result'
import { cardURL } from './cards'
import { audio } from './audio'
import {
  callPoints,
  handTarget,
  isJoker,
  lead,
  rank,
  suit,
  suits,
  winner,
  type Card,
  type Play,
  type View,
} from './game/rules'
import type { Snapshot } from './session'

const hand = $('hand')
const center = $('trick')
const steps = $('actions')
let collecting: Play[] | undefined
let pending: number
let previous: Snapshot | undefined
let burst: (pos: DOMRect, count: number) => void = () => {}
let started = false
export function enableEffects() {
  if (started || reduced()) return
  started = true
  import('./spark')
    .then((m) => m.init())
    .then((f) => (burst = f))
    .catch(() => {
      // Without accelerated graphics, CSS still handles deal, sweep and result.
    })
}
const relative = (v: View, seat: number) => (seat - v.seat + v.options.players) % v.options.players
const isMe = (v: View) => v.turn === v.seat && !collecting
export function locked() {
  return !!collecting
}

let coaching = false

export function setCoach(enabled: boolean) {
  coaching = enabled
  if (previous) paint(previous, true)
}

export function resetTable() {
  clearTimeout(pending)
  previous = undefined
  collecting = undefined
  coaching = false
  center.replaceChildren()
  hand.replaceChildren()
  $('seats').replaceChildren()
  setContent(steps, '')
  setContent($('topbar'), '')
  setContent($('tools'), '')
  $('cloth').className = ''
}

function taken(count: number) {
  return t(`${count} taken`, `${count} ${count === 1 ? 'لمّة' : 'لمّات'}`)
}

const settled = (v: View) => v.phase === 'round' || v.phase === 'end'

export function updateHeader(s: Snapshot) {
  const { options, seat, scores, won, bid, trump, maker } = s.view
  const us = seat % 2
  const live = bid > 0 && !settled(s.view) && ![0, 1].some((side) => won[side] >= handTarget(s.view, side))
  const needed = (side: number) => handTarget(s.view, side)
  const points = (side: number) => callPoints(s.view, maker % 2 === side)
  const readScore = (side: number) => {
    const progress = live
      ? t(
          `${won[side]} of ${needed(side)} for ${points(side)} points`,
          `${won[side]} من ${needed(side)} عشان ${points(side)} نقاط`,
        )
      : taken(won[side])
    return `${team(side === us)} ${scores[side]} · ${progress}`
  }
  const score = (ours: boolean) => {
    const side = ours ? us : 1 - us
    const count = won[side]
    const label = live
      ? `<span class="hand-goal" title="${readScore(side)}"><bdi dir="ltr">${count}<span>/</span>${needed(side)}</bdi><bdi class="stake" dir="ltr">+${points(side)}</bdi></span>`
      : `<span>${taken(count)}</span>`
    const ratio = Math.min(100, (scores[side] * 100) / options.target)
    const pearls = Array.from(
      { length: options.old ? 8 : 9 },
      (_, i) => `<i class="${i < count ? 'full' : ''} ${bid && i + 1 === needed(side) ? 'goal' : ''}"></i>`,
    ).join('')
    return `<span class="wing ${ours ? 'us' : 'them'}" style="--reach:${ratio}%">
      <span class="total"><span><i class="gem"></i>${team(ours)}</span><b>${scores[side]}</b></span>
      <span class="trail">${label}<span class="pearls" aria-hidden="true">${pearls}</span></span>
    </span>`
  }
  const call = bid
    ? `<span class="call-number ${maker % 2 === us ? 'us' : 'them'}"><b>${bid}</b>${trump ? pip(trump) : ''}</span>`
    : ''
  const target = `<span class="finish-line" title="${t('Goal', 'الهدف')}">${icon('Trophy')}${options.target}</span>`
  const readCall = bid ? ` · ${t('Call', 'الطلب')} ${bid} ${trump ? suitName(trump) : ''}` : ''
  const label = `${readScore(us)} · ${readScore(1 - us)}${readCall} · ${t('Goal', 'الهدف')} ${options.target}`
  const invite = s.code
    ? tool('leaders', 'Trophy', t('Leaderboard', 'الصدارة'))
    : `<button class="invite" data-do="invite" aria-label="${t('Invite friends', 'اعزم ربعك')}">${icon('UserRoundPlus')}<span>${t('Invite', 'اعزم ربعك')}</span></button>`
  setContent(
    $('topbar'),
    `<div class="left">
    ${tool('home', 'House', t('Home', 'الرئيسية'))}
    <button data-do="new" class="mode">${mode(options)}${icon('ChevronDown')}</button>
    </div>
    <button class="scores" data-do="scores" aria-label="${label}" title="${t('Score', 'النتيجة')}">
    ${score(true)}<span class="contract">${call}${target}</span>${score(false)}
    </button>
    <div class="right">
      ${invite}
      ${tool('sound', audio.enabled ? 'Volume2' : 'VolumeX', audio.enabled ? t('Mute', 'سكّر الصوت') : t('Sound on', 'شغّل الصوت'))}
      ${tool('menu', 'Menu', t('Menu', 'القائمة'))}
    </div>`,
  )
}
const previousMarkup = new WeakMap<HTMLElement, string>()
function setContent(el: HTMLElement, value: string) {
  if (previousMarkup.get(el) !== value) {
    el.innerHTML = value
    previousMarkup.set(el, value)
  }
}
function optionsBid(v: View, bid: number) {
  return v.options.old && bid === 8 ? t('All eight', 'كوت') : bidName(bid)
}
function paintSeats(s: Snapshot, deal: boolean) {
  const v = s.view
  const n = s.players.length
  const seats = $('seats')
  if (deal || seats.childElementCount !== n) {
    seats.innerHTML = Array.from(
      { length: n },
      (_, i) =>
        `<div class="seat p${i}"><div class="rack"></div><div class="person"></div><div class="talk"></div></div>`,
    ).join('')
  }
  for (let i = 0; i < n; i++) {
    const seat = (i + v.seat) % n
    const player = s.players[seat]
    const tile = seats.children[i] as HTMLElement
    const me = i === 0
    const live = !collecting && v.turn === seat && !['round', 'end'].includes(v.phase)
    tile.className = `seat p${i} ${i % 2 ? 'them' : 'us'} ${live ? 'active' : ''}`
    tile.dataset.seat = String(seat)
    const bid = v.bids[seat]
    const hasBid =
      bid !== null && (v.phase === 'bid' || v.phase === 'trump' || (v.phase === 'play' && v.maker === seat))
    const bubble = hasBid
      ? `<span class="call ${bid ? 'raised' : ''}">${optionsBid(v, bid!)}${v.trump ? pip(v.trump) : ''}</span>`
      : ''
    const dealer =
      seat === v.dealer ? `<span class="dealer" title="${t('Dealer', 'الموزّع')}">${t('D', 'م')}</span>` : ''
    const role = i % 2 ? t('Opponent', 'خصم') : t('Partner', 'رفيجك')
    const title = seatName(s, seat) + (me ? '' : ' · ' + role) + (player.bot ? t(' · Bot', ' · آلي') : '')
    setContent(
      tile.querySelector('.person')!,
      `<div class="frame" title="${title}">${portrait(player.avatar)}${dealer}</div><div class="name"><i class="gem"></i><bdi>${seatName(s, seat)}</bdi>${!player.connected ? icon('WifiOff') : ''}</div>${bubble}${live && !player.bot && v.options.timer > 0 && s.deadline ? '<span class="clock"></span>' : ''}`,
    )
    if (me) continue
    const rack = tile.querySelector('.rack')!
    const count = settled(v) && !collecting ? 0 : v.counts[seat]
    if (deal || rack.childElementCount !== count) {
      while (rack.children.length > count) rack.lastChild!.remove()
      for (let j = 0; j < count; j++) {
        let img = rack.children[j] as HTMLImageElement
        if (!img) {
          img = new Image()
          img.alt = ''
          img.src = cardURL('back')
          img.draggable = false
          rack.append(img)
        }
        const dx = j - (count - 1) / 2
        img.style.transform = `translate(${dx * 26}%,${dx * dx * 0.63}%) rotate(${dx * 5}deg)`
        if (deal)
          fly(img, center.getBoundingClientRect(), 95 * j + (((seat - v.dealer + n - 1) % n) * 95) / n)
      }
    }
  }
  updateClock()
}

export function updateClock() {
  const el = document.querySelector('.clock')
  if (!el || !previous) return
  el.textContent = String(
    Math.max(0, Math.min(previous.view.options.timer, Math.ceil((previous.deadline - Date.now()) / 1000))),
  )
}
function centerOf(el: DOMRect) {
  return [el.left + el.width / 2, el.top + el.height / 2]
}
function fly(el: HTMLElement, from: DOMRect, delay = 0, flip = false) {
  if (reduced()) return
  const [x, y] = centerOf(from)
  const [tx, ty] = centerOf(el.getBoundingClientRect())
  const root = el.closest('.rack')
  const angle = root ? (parseFloat(getComputedStyle(root).getPropertyValue('--angle')) * Math.PI) / 180 : 0
  const dx = (x - tx) * Math.cos(angle) + (y - ty) * Math.sin(angle)
  const dy = (y - ty) * Math.cos(angle) - (x - tx) * Math.sin(angle)
  const base = `translate(${dx}px,${dy}px) rotate(-26deg) scale(.62)`
  const tilt = flip ? ' rotateY(86deg)' : ''
  el.animate(
    [
      { transform: base + tilt, opacity: delay ? 0 : 0.84 },
      { opacity: 1, offset: 0.21 },
      { transform: el.style.transform + ' scale(1.04)', offset: 0.82 },
      { transform: el.style.transform },
    ],
    { duration: delay ? 460 : 350, easing: 'cubic-bezier(.2,.75,.24,1)', fill: 'backwards', delay },
  )
}
function sortValue(c: Card) {
  return isJoker(c) ? 160 - rank(c) : ['S', 'H', 'C', 'D'].indexOf(suit(c)!) * 32 - rank(c)
}
function renderHand(v: View, deal: boolean) {
  hand.inert = !!collecting || settled(v)
  const cards = settled(v) && !collecting ? [] : [...v.hand].sort((a, b) => sortValue(a) - sortValue(b))
  const mine = v.phase === 'play' && isMe(v)
  const legal = v.legal.flatMap((a) => (a.type === 'play' ? [a.card] : []))
  const old = new Map(
    Array.from(hand.children, (el) => [(el as HTMLElement).dataset.card, el as HTMLButtonElement]),
  )
  if (deal) {
    hand.replaceChildren()
    old.clear()
  }
  cards.forEach((c, i) => {
    const button = old.get(c) ?? document.createElement('button')
    if (!old.has(c)) {
      button.className = 'card'
      button.dataset.card = c
      button.innerHTML = `<img src="${cardURL(c)}" alt="${cardName(c)}" draggable="false">`
      hand.append(button)
    }
    old.delete(c)
    const playable = mine && legal.includes(c)
    if (v.phase === 'play') button.classList.remove('lifted')
    const img = button.querySelector('img')!
    if (img.alt !== cardName(c)) img.alt = cardName(c)
    button.classList.toggle('illegal', mine && !playable)
    button.classList.toggle('playable', playable)
    button.setAttribute('aria-disabled', String(!playable))
    const dx = i - (cards.length - 1) / 2
    button.style.transform = `translate(calc(var(--step) * ${dx}), ${dx * dx * 1.17}%) rotate(${dx * 4.3}deg)`
    if (deal) fly(button, center.getBoundingClientRect(), 95 * i + 90, true)
  })
  for (const el of old.values()) el.remove()
}

function renderTrick(s: Snapshot, from: Map<number, DOMRect>) {
  const v = s.view
  const cards = collecting || v.trick
  const best = cards.length ? winner(cards, v.trump!) : -1
  for (const el of [...center.children]) {
    if (!cards.some((p) => p.card === (el as HTMLElement).dataset.value)) el.remove()
  }
  cards.forEach((p, j) => {
    const i = relative(v, p.seat)
    const origin = from.get(p.seat)
    let el = center.children[j] as HTMLElement
    const fresh = !el
    if (fresh) {
      el = document.createElement('div')
      el.dataset.value = p.card
      el.innerHTML = `<img draggable="false" src="${cardURL(p.card)}" alt="${cardName(p.card)}">`
      center.append(el)
    }
    el.className = 'played' + (p.dead ? ' dead' : '') + (collecting && best === p.seat ? ' taken' : '')
    const a = (i * 2 * Math.PI) / v.options.players
    const six = v.options.players === 6
    const rotation = [4, -6, 6, -5, 7, -5][i]
    el.style.transform = `translate(${Math.sin(a) * (six ? 126 : 99)}%,${Math.cos(a) * (six ? (i % 3 === 0 ? 70 : 87) : 46)}%) rotate(${rotation}deg)`
    if (fresh && origin) fly(el, origin, 0, i !== 0)
  })
  return best
}

function actionPanel(s: Snapshot, best: number) {
  const v = s.view
  const mine = isMe(v)
  const { phase, options } = v
  const guided = coaching && !s.code && !s.ranked
  const next = mine && guided ? hint(v) : undefined
  const tip = guided ? lesson(v, next) : ''
  for (const el of hand.querySelectorAll<HTMLButtonElement>('.card')) {
    el.removeAttribute('aria-description')
    el.classList.toggle('suggested', next?.type === 'play' && el.dataset.card === next.card)
  }
  let html = ''
  steps.className = phase
  const turn = `<bdi>${seatName(s, v.turn)}</bdi>`
  const thinking = t(`${turn}’s turn`, `دور ${turn}`)
  if (collecting) {
    const name = `<bdi>${seatName(s, best)}</bdi>`
    const winner = best === v.seat ? t('You took it!', 'اللمّة لك!') : t(`${name} took it`, `اللمّة لـ${name}`)
    const result = settled(v) ? v.history.at(-1) : null
    const award =
      result && result.team === best % 2
        ? `<bdi class="stake ${result.team === v.seat % 2 ? 'us' : 'them'}" dir="ltr">+${result.points}</bdi>`
        : ''
    html = `<div class="prompt">${icon('Crown')}${winner}${award}</div>`
    steps.className = 'play'
  } else if (phase === 'bid' || phase === 'trump') {
    const bidding = phase === 'bid'
    const prompt = bidding
      ? v.malzoom
        ? t('Five or more?', 'ملزوم.. باب ولا أكثر؟')
        : t('How many for us?', 'جم تطلب؟')
      : t('What’s trump?', 'شنو الحكم؟')
    const choices = options.old ? [5, 6, 7, 8, 0] : [5, 6, 7, 8, 9, 0]
    const bids = choices
      .map((b) => {
        const legal = v.legal.some((a) => a.type === 'bid' && a.bid === b)
        const named = (b === 5 && ar) || b === 9 || (options.old && b === 8)
        const name = named ? `<small>${optionsBid(v, b)}</small>` : ''
        const selected = next?.type === 'bid' && next.bid === b ? 'suggested' : ''
        return `<button class="choice bid${b} ${selected}" data-bid="${b}" ${!legal ? 'disabled' : ''}><b>${b || bidName(0)}</b>${name}</button>`
      })
      .join('')
    const trump = suits
      .map(
        (c) =>
          `<button data-trump="${c}" class="choice ${next?.type === 'trump' && next.suit === c ? 'suggested' : ''}">${pip(c)}<small>${suitName(c)}</small></button>`,
      )
      .join('')
    html = `${tip || `<div class="caption"><i></i>${mine ? prompt : thinking}<i></i></div>`}
      ${mine || bidding ? `<div class="choices ${mine ? '' : 'waiting'}">${bidding ? bids : trump}</div>` : ''}`
  } else if (phase === 'play') {
    const follow = lead(v.trick, v.trump!)
    const play =
      follow && v.hand.some((c) => suit(c) === follow)
        ? t('Your turn ', 'دورك ') + pip(follow)
        : !v.trick.length
          ? t('You lead', 'إنت تفتح')
          : t('Your turn', 'دورك')
    html = tip || `<div class="prompt ${mine ? 'my-turn' : ''}">${mine ? play : thinking}</div>`
  } else {
    html = celebration(s)
  }
  const enteringResult =
    html && !collecting && (phase === 'end' || phase === 'round') && !steps.querySelector('.result')
  setContent(steps, html)
  if (next) {
    const choice = $('cloth').querySelector('.suggested')
    choice?.setAttribute('aria-description', t('Suggested move', 'جرّب هذي'))
  }
  if (enteringResult) showTally(steps, s.view)
}

function tools(s: Snapshot) {
  const v = s.view
  const round = t('Deal ', 'توزيعة ') + v.round
  setContent(
    $('tools'),
    `<div class="utility">
    <button data-do="scores" class="info">${icon('History')} ${round}</button>
    ${tool('rules', 'CircleHelp', t('How to play', 'شلون نلعب؟'))}
    </div><button class="emote" data-do="react" aria-label="${t('React', 'تفاعل')}">${icon('MessageCircleMore')}</button>`,
  )
}

function react(s: Snapshot) {
  const r = s.reaction
  if (!r || r.at === previous?.reaction?.at || Date.now() - r.at > 3500) return
  const el = document.querySelector<HTMLElement>(`.p${relative(s.view, r.seat)} .talk`)!
  el.innerHTML = `<div>${phrase(r.id)}</div>`
  audio.play('reaction')
  audio.react(r.id, s.players[r.seat].avatar, pan(s.view, r.seat))
  const bubble = el.firstElementChild!
  setTimeout(() => bubble.remove(), 2700)
}
function pan(v: View, seat: number) {
  return 0.62 * Math.sin((relative(v, seat) * Math.PI * 2) / v.options.players)
}
function sweep(seat: number) {
  if (reduced()) return
  const dest = document.querySelector(`[data-seat="${seat}"] .frame`)!
  const rect = dest.getBoundingClientRect()
  burst(rect, 24)
  const [tx, ty] = centerOf(rect)
  for (const el of center.children) {
    const [x, y] = centerOf(el.getBoundingClientRect())
    el.animate(
      [{}, { transform: `translate(${tx - x}px,${ty - y}px) scale(.25) rotate(24deg)`, opacity: 0 }],
      { duration: 400, fill: 'forwards', easing: 'ease-in-out' },
    )
  }
}
export function paint(s: Snapshot, refresh = false) {
  const v = s.view
  const old = previous?.view
  const deal = !old || old.round !== v.round || v.commitment !== old.commitment || s.code !== previous?.code
  if (deal || (collecting && v.trick.length)) {
    clearTimeout(pending)
    collecting = undefined
    center.replaceChildren()
    if (deal && !settled(v) && v.hand.length) audio.deal(v.hand.length, 1.2)
  }
  const justTook = !deal && v.tricks.length > old.tricks.length
  if (justTook) collecting = v.tricks.at(-1)
  if (settled(v)) coaching = false
  if (!refresh && !deal) {
    v.bids.forEach((bid, i) => {
      if (bid !== null && old.bids[i] === null) {
        audio.play('chip', pan(v, i))
        audio.say(v.malzoom && bid === 5 ? 'malzoom' : bid, s.players[i].avatar, pan(v, i))
      }
    })
    if (v.trump && !old.trump) audio.say(v.trump, s.players[v.maker].avatar, pan(v, v.maker))
    if ((!settled(v) && v.hand.length) || justTook) {
      if (justTook || v.trick.length > old.trick.length) audio.play('snap', pan(v, old.turn), 0.205)
      if (isMe(v) && v.turn !== old.turn) audio.play('turn')
    }
  }
  const from = new Map<number, DOMRect>()
  for (const p of collecting || v.trick) {
    const el =
      p.seat === v.seat
        ? hand.querySelector(`[data-card="${p.card}"]`)
        : document.querySelector(`[data-seat="${p.seat}"] .rack`)
    if (el) from.set(p.seat, el.getBoundingClientRect())
  }
  $('cloth').className = `bo${v.options.players} phase-${collecting ? 'play' : v.phase}`
  $('cloth').classList.toggle('clinched', !!collecting && settled(v))
  updateHeader(s)
  paintSeats(s, deal)
  renderHand(v, deal)
  const best = renderTrick(s, from)
  tools(s)
  actionPanel(s, best)
  if (deal && !reduced())
    steps.animate([{ opacity: 0, transform: 'translateY(8px)' }, {}], {
      duration: 320,
      delay: 850,
      fill: 'backwards',
    })
  react(s)
  previous = s
  updateClock()
  if (justTook) {
    pending = window.setTimeout(() => {
      audio.play('trick', pan(v, best))
      sweep(best)
      pending = window.setTimeout(() => {
        collecting = undefined
        if (previous) paint(previous, true)
        if (v.phase === 'round' || v.phase === 'end') {
          const r = v.history.at(-1)!
          const win = r.team === v.seat % 2
          const special = v.reason === 'kout' ? 'kout' : r.bid === 9 && r.made ? 'bawan' : null
          const cue = special
            ? win
              ? special
              : 'crushed'
            : v.phase === 'end'
              ? win
                ? 'victory'
                : 'defeat'
              : win
                ? 'win'
                : 'lose'
          audio.play(cue)
          audio.play('count', 0, 0.32)
          if (special)
            audio.say(special === 'kout' ? 'kout' : 9, s.players[special === 'kout' ? best : r.maker].avatar)
          const reward = previous?.reward
          if (reward && (reward.achievements.length || reward.level > reward.previousLevel)) {
            audio.play(reward.level > reward.previousLevel ? 'level' : 'award', 0, 1.25)
          }
          if (win && !reduced()) {
            burst(
              (steps.querySelector('.insignia') ?? steps).getBoundingClientRect(),
              special ? 240 : v.reason ? 160 : 65,
            )
          }
        } else if (v.turn === v.seat) audio.play('turn')
      }, 420)
    }, 990)
  }
}
