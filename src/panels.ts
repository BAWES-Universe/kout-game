import {
  $,
  ar,
  cardName,
  esc,
  icon,
  messages,
  mode,
  phrase,
  pip,
  portrait,
  seatName,
  t,
  team,
  tool,
  type Icon,
} from './design'
import { guide } from './guide'
import { inviteQR } from './qr'
import { audio } from './audio'
import { verified } from './audit'
import { callPoints, defaults, handTarget, winner, type Options, type Result } from './game/rules'
import { cardURL } from './cards'
import type { Profile, Snapshot } from './session'

export const dialog = $('dialog') as HTMLDialogElement
export const urlFor = (code: string) => new URL('?room=' + encodeURIComponent(code), location.href).href
const emblems: Record<string, Icon> = {
  menu: 'Settings',
  profile: 'Pencil',
  scores: 'Trophy',
  new: 'Spade',
  invite: 'Users',
  share: 'UserRoundPlus',
  join: 'Handshake',
  rules: 'BookOpen',
  react: 'MessageCircleMore',
  error: 'WifiOff',
}

// Keep a player's place when a live room updates. In particular a bot playing
// a card must not close the hand history or snap the scroll back to the top.
export function display(id: string, title: string, content: string, cancel = true) {
  const refresh = dialog.open && dialog.dataset.id === id
  const top = refresh ? dialog.querySelector('.content')?.scrollTop : 0
  const sections = new Map<string, boolean>()
  if (refresh) {
    for (const d of dialog.querySelectorAll('details[data-section]')) {
      sections.set((d as HTMLElement).dataset.section!, d.hasAttribute('open'))
    }
  }
  const active = document.activeElement as HTMLElement | null
  const focus =
    !refresh || !active || !dialog.contains(active)
      ? null
      : active.dataset.key
        ? `[data-key="${active.dataset.key}"]`
        : active.dataset.do
          ? `[data-do="${active.dataset.do}"]`
          : active.dataset.players
            ? `[data-players="${active.dataset.players}"]`
            : active.parentElement?.dataset.section
              ? `[data-section="${active.parentElement.dataset.section}"] summary`
              : null
  dialog.dataset.id = id
  dialog.setAttribute('aria-labelledby', 'dialog-title')
  dialog.innerHTML = `<div class="dialog-head">
    ${emblems[id] ? `<span class="panel-stamp">${icon(emblems[id])}</span>` : ''}
    <h2 id="dialog-title">${title}</h2>
    ${id === 'share' ? `<button class="room-language" data-do="language" lang="${ar ? 'en' : 'ar'}">${ar ? 'English' : 'العربية'}</button>` : ''}
    ${cancel ? tool('close', 'X', t('Close', 'سكّر')) : ''}</div>
    <div class="content">${content}</div>`
  if (!dialog.open) dialog.showModal()
  for (const [key, open] of sections) {
    const d = dialog.querySelector<HTMLDetailsElement>(`[data-section="${key}"]`)
    if (d) d.open = open
  }
  if (focus) dialog.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  dialog.querySelector('.content')!.scrollTop = top || 0
}

function line(action: string, shape: Icon, label: string, checked: boolean) {
  return `<button class="line" data-do="${action}" role="switch" aria-checked="${checked}">${icon(shape)}${label}<span class="toggle"></span></button>`
}
function shortcut(action: string, shape: Icon, label: string) {
  return `<button data-do="${action}">${icon(shape)}${label}</button>`
}
export function menu(s: Snapshot | undefined, profile: Profile) {
  display(
    'menu',
    s ? t('At the table', 'بالديوانية') : t('Settings', 'الإعدادات'),
    `
    <div class="profile-strip">
      <button data-do="profile">${portrait(profile.avatar)}<bdi>${esc(profile.name)}</bdi>${icon('Pencil')}</button>
      <button data-do="language" lang="${ar ? 'en' : 'ar'}">${icon('Globe')}${ar ? 'English' : 'العربية'}</button>
    </div>
    <button class="outline rank-entry" data-do="ranked">${icon('Crown')}${t('Ranked challenge', 'تحدّي الصدارة')}</button>
    <div class="shortcuts">
      ${s ? shortcut('scores', 'History', t('Score', 'النتيجة')) + shortcut('home', 'House', t('Home', 'الرئيسية')) : ''}
      ${shortcut('new', 'Spade', t('New game', 'لعبة يديدة'))}
      ${s?.ranked ? shortcut('join', 'Users', t('Join a table', 'دش طاولة')) : shortcut('invite', 'UserRoundPlus', s?.code && !s.lobby ? t('New table', 'طاولة يديدة') : t('Invite friends', 'اعزم ربعك'))}
      ${shortcut('career', 'Trophy', t('My profile', 'ملفي'))}
      ${shortcut('leaders', 'ChartNoAxesColumn', t('Rankings', 'الترتيب'))}
      ${shortcut('learn', 'WandSparkles', t('Teach me', 'علّمني الكوت'))}
      ${shortcut('rules', 'BookOpen', t('How to play', 'شلون نلعب؟'))}
    </div>
    ${line('sound', audio.enabled ? 'Volume2' : 'VolumeX', t('Sound', 'الصوت'), audio.enabled)}
    ${line('voice', 'Mic', t('Kuwaiti voices', 'أصوات اللعيبة'), audio.voice)}
    ${line('music', 'Music', t('Music', 'الموسيقى'), audio.music)}
    ${line('motion', 'WandSparkles', t('Less motion', 'خفّف الحركة'), document.body.classList.contains('quiet'))}
    `,
  )
}
function profileEditor(profile: Profile, compact = false) {
  const selection = `<div class="profiles">${Array.from(
    { length: 8 },
    (_, i) =>
      `<button data-avatar="${i}" aria-label="${t('Portrait ', 'الشخصية ')}${i + 1}" aria-pressed="${i === profile.avatar}" class="${i === profile.avatar ? 'selected' : ''}">${portrait(i)}${icon('Check')}</button>`,
  ).join('')}</div>`
  const field = `<input type="text" id="name" dir="auto" maxlength="20" value="${esc(profile.name)}" aria-label="${t('Your name', 'اسمك')}" placeholder="${t('Your name', 'اسمك')}" autocomplete="nickname" enterkeyhint="done">`
  return compact
    ? `<div class="pocket-name">${portrait(profile.avatar)}${field}</div>`
    : `${selection}${field}`
}
export function profilePanel(profile: Profile) {
  display(
    'profile',
    t('Choose your look', 'اختار شخصيّتك'),
    `
    ${profileEditor(profile)}
    <p>${t('Your friends will see this when you take your next seat.', 'ربعك بيشوفون اسمك وصورتك أول ما تدش طاولة يديدة.')}</p>
    <button class="gold" data-do="save">${icon('Check')}${t('Save', 'حفظ')}</button>`,
  )
}

const bid = (r: Pick<Result, 'bid' | 'malzoom' | 'trump'>) => {
  if (!r.bid) return '—'
  const text =
    r.malzoom && r.bid === 5
      ? t('Forced 5', 'ملزوم')
      : r.bid === 9
        ? t('All nine', 'باون')
        : r.bid === 5 && ar
          ? 'باب'
          : r.bid
  return `<span class="called">${text}${r.trump ? pip(r.trump) : ''}</span>`
}
export function scores(s: Snapshot) {
  const v = s.view
  const us = v.seat % 2
  const settled = v.phase === 'round' || v.phase === 'end'
  const last = settled ? v.history.at(-1) : null
  const points = (side: number) => {
    const ours = side === us
    const calling = side === v.maker % 2
    if (last) {
      const earned = last.team === side ? last.points : 0
      return `${t('This deal', 'هالتوزيعة')} <bdi dir="ltr">${earned ? '+' + earned : 0}</bdi>`
    }
    const label = calling
      ? ours
        ? t('If we make it', 'إذا يبناه')
        : t('If they make it', 'إذا يابوه')
      : ours
        ? t('If we stop them', 'إذا كسرناه')
        : t('If they stop us', 'إذا كسروه')
    return `${label} <bdi dir="ltr">+${callPoints(v, calling)}</bdi>`
  }
  const stats = (ours: boolean) => {
    const side = ours ? us : 1 - us
    const target = handTarget(v, side)
    const players = s.players
      .map((p, i) => (i % 2 === side ? `<span title="${seatName(s, i)}">${portrait(p.avatar)}</span>` : ''))
      .join('')
    const names = s.players
      .map((_, i) => (i % 2 === side ? `<bdi>${seatName(s, i)}</bdi>` : ''))
      .filter(Boolean)
      .join(' · ')
    return `<section class="${ours ? 'us' : 'them'}">
      <div class="players">${players}</div>
      <h3>${team(ours)}</h3><b class="count">${v.scores[side]}</b>
      <div class="distance"><i style="width:${Math.min(v.scores[side] / v.options.target, 1) * 100}%"></i></div>
      <div class="team-names">${names}</div>
      <div class="hands-won">${t('Hands', 'اللمّات')} <b dir="ltr">${v.won[side]}${target ? ' / ' + target : ''}</b></div>
      ${target ? `<div class="deal-points">${points(side)}</div>` : ''}
    </section>`
  }
  const history = [...v.history]
    .reverse()
    .map(
      (r) => `
    <tr>
      <th scope="row">${r.round}</th>
      <td><bdi>${r.maker < 0 ? t('All passed', 'الكل طاف') : seatName(s, r.maker)}</bdi></td>
      <td>${bid(r)}${r.bid ? `<span class="call-outcome">${r.made ? t('Made', r.maker % 2 === us ? 'يبناه' : 'يابوه') : t('Stopped', 'انكسر')}</span>` : ''}</td>
      <td class="${r.team === us ? 'us' : 'them'}">${r.team < 0 ? '—' : `${team(r.team === us)} <bdi dir="ltr">+${r.points}</bdi>`}</td>
      <td><bdi dir="${ar ? 'rtl' : 'ltr'}"><span>${r.scores[us]}</span> · <span>${r.scores[1 - us]}</span></bdi></td>
    </tr>`,
    )
    .join('')
  const deal = [...v.tricks]
    .map((trick, i) => {
      const best = winner(trick, v.trump!)
      const cards = trick
        .map(
          (p) =>
            `<img src="${cardURL(p.card)}" alt="${p.card}" title="${seatName(s, p.seat)} · ${cardName(p.card)}" class="${p.seat === best ? 'took' : p.dead ? 'dead' : ''}">`,
        )
        .join('')
      return `<li><b>${i + 1}</b><div>${cards}</div><bdi class="${best % 2 === us ? 'us' : 'them'}">${seatName(s, best)}</bdi></li>`
    })
    .reverse()
    .join('')
  const held =
    v.maker < 0
      ? v.phase === 'round'
        ? t('All passed', 'الكل طاف')
        : t('Waiting for a call', 'منو يفتح؟')
      : `<bdi>${seatName(s, v.maker)}</bdi> ${bid(v)}`
  const receipt = v.reveal
    ? `<p>${verified(s) ? t('Every deal and play checks out.', 'راجعنا اللعب من أول ورقة، كله تمام.') : t('We couldn’t match this game to the original shuffle.', 'ما قدرنا نطابق اللعب مع الخلطة الأولى.')}</p>
    <button class="outline" data-do="audit">${t('Save replay', 'نزّل سجل اللعبة')}</button>`
    : `<p>${t('Keep this shuffle code. When the game ends, you can check every card against it.', 'خلّ هالرمز عندك. عقب اللعبة تقدر تتأكّد من كل ورقة انوزّعت.')}</p>`
  display(
    'scores',
    t('Score', 'النتيجة'),
    `
    <div class="score-book">
      <div class="race">${icon('Trophy')}${t('First to', 'اللعب لي')} ${v.options.target}</div>
      <div class="totals">${stats(true)}${stats(false)}</div>
      <div class="current-deal"><strong>${t('Deal', 'توزيعة')} ${v.round}</strong><span>${held}</span></div>
    </div>
    ${deal ? `<details data-section="tricks"><summary>${icon('Spade')}${t('Hands this deal', 'منو خذا اللمّات؟')}</summary><ol class="trick-book">${deal}</ol></details>` : ''}
    <details data-section="history" open><summary>${icon('History')}${t('Past deals', 'التوزيعات اللي طافت')}</summary>
      ${history ? `<table><thead><tr><th>#</th><th>${t('Player', 'اللاعب')}</th><th>${t('Call', 'الطلب')}</th><th>${t('Points', 'النقاط')}</th><th>${t('Score', 'النتيجة')}</th></tr></thead><tbody>${history}</tbody></table>` : `<p>${t('Your first score goes here after this deal.', 'نحط أول حسبة هني عقب هالتوزيعة.')}</p>`}
    </details>
    <details data-section="audit"><summary>${icon('ShieldCheck')}${t('Fair play', 'شيّك عالخلطة')}</summary>
      ${receipt}<code dir="ltr">${v.commitment}</code>
    </details>`,
  )
}

function settings(o: Options) {
  const row = (
    key: keyof Options,
    label: string,
    values: [string | number | boolean, string][],
    glyph?: Icon,
  ) =>
    `<label class="table-option">${glyph ? icon(glyph) : ''}<span>${label}</span><select data-key="${key}">${values.map(([value, text]) => `<option value="${value}" ${o[key] === value ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`
  const binary: [boolean, string][] = [
    [true, t('On', 'إي')],
    [false, t('Off', 'لا')],
  ]
  const tables = ([4, 6, 0] as const)
    .map((n) => {
      const on = (o.old ? 0 : o.players) === n
      const cards = n === 6 ? ['back', 'back', 'back'] : n === 4 ? ['back', 'back'] : ['AS', 'AH']
      return `<button data-players="${n}" class="${on ? 'selected' : ''}" aria-pressed="${on}"><span aria-hidden="true">${cards.map((c) => `<img alt="" src="${cardURL(c)}">`).join('')}</span>${mode({ ...o, players: n === 6 ? 6 : 4, old: n === 0 })}</button>`
    })
    .join('')
  return `<div class="seg">${tables}</div>
    ${row(
      'difficulty',
      t('Difficulty', 'قوّة اللعب'),
      [
        ['easy', t('Easy', 'خفيف')],
        ['normal', t('Regular', 'عادي')],
        ['hard', t('Expert', 'قوي')],
      ],
      'Dices',
    )}
    ${row(
      'target',
      t('Play to', 'نلعب لي جم؟'),
      [31, 51, 71, 101].map((n) => [n, String(n)]),
      'Trophy',
    )}
    ${row(
      'timer',
      t('Time per turn', 'وقت كل دور'),
      [0, 15, 30, 45, 60].map((n) => [n, n ? n + t(' seconds', ' ثانية') : t('No limit', 'على راحتك')]),
      'Clock3',
    )}
    <details data-section="house"><summary>${icon('Settings')}${t('House rules', 'قوانين الديوانية')}</summary>
    ${row('forceDealer', t('Dealer must call if all pass', 'الموزّع ملزوم إذا الكل طاف؟'), binary)}
    ${
      !o.old && o.forceDealer
        ? row('malzoom', t('Miss a forced five', 'إذا انكسر الملزوم'), [
            [5, t('They get 5', 'لهم 5')],
            [10, t('They get 10', 'لهم 10')],
          ])
        : ''
    }
    ${
      o.old
        ? ''
        : row('bawan', t('All nine wins the game', 'الباون يخلّص اللعبة؟'), [
            ['first', t('First deal only', 'بأول توزيعة')],
            ['always', t('Any deal', 'بأي توزيعة')],
            ['never', t('Points only', 'نقاط بس')],
          ])
    }
    ${row('kout', t('Win at 51 to zero', 'كوت على 51 وصفر؟'), binary)}
    ${
      o.old
        ? ''
        : row('jokerLead', t('Open with a joker', 'متى نبلّش بجوكر؟'), [
            ['standard', t('Usual rules', 'مثل العادة')],
            ['bid', t('Only on 8 or 9', 'على 8 أو 9 بس')],
            ['all', t('Trumps all out', 'عقب كل الحكم')],
            ['ace', t('Trump ace down', 'عقب إكّة الحكم')],
          ])
    }
    ${o.old ? '' : `<p class="house-note">${jokerRule(o)}</p>`}
    </details>`
}
function jokerRule(o: Options) {
  const highCall = t(
    'Call eight to open with red, or nine for either joker.',
    'على 8 تبلّشون بالجيكر، وعلى باون بأي واحد.',
  )
  switch (o.jokerLead) {
    case 'standard':
      return (
        highCall +
        ' ' +
        t(
          'Anyone can open with either after the top four trumps are out.',
          'وعقب ما تنزل كبار الحكم الأربعة، الكل يقدر يبلّش بأي واحد.',
        )
      )
    case 'bid':
      return highCall
    case 'ace':
      return t(
        'If you picked trumps and don’t have the ace, you can open with either joker straight away.',
        'إذا إنت اللي حكّمت وما عندك إكّة الحكم، تقدر تبلّش بأي جوكر على طول.',
      )
    case 'all':
      return t('Wait until every card of the trump suit has been played.', 'ننطر لين ينزل الحكم كله.')
  }
}
export function setup(o: Options, profile: Profile, online: boolean) {
  display(
    online ? 'invite' : 'new',
    online ? t('Invite friends', 'اعزم ربعك') : t('New game', 'لعبة يديدة'),
    `
    ${online ? profileEditor(profile, true) : ''}
    ${settings(o)}
    <p class="mode-note">${online ? t('Play with friends to earn XP. Your rank stays put.', 'مع ربعك تكسب خبرة من غير ما يتغيّر ترتيبك.') : t('Practice offline. Your stats stay the same.', 'لعب للتدريب، ما ينحسب بسجلّك.')}</p>
    <div class="cta">
      ${
        online
          ? `<button class="gold" data-do="create">${icon('UserRoundPlus')}${t('Start a private table', 'افتح طاولة لربعك')}</button>`
          : `<button class="gold" data-do="solo">${icon('Spade')}${t('Play now', 'يلا نلعب')}</button>
      <button class="outline" data-do="friends">${icon('Users')}${t('Play with friends', 'العب مع ربعك')}</button>`
      }
      <button class="quiet-button" data-do="join">${t('Have a code? Join a table', 'عندك رمز؟ دش الطاولة')}</button>
    </div>`,
  )
}

// An etched dhow under a pearl moon. No external image or font dependency.
const dhow = `<svg class="dhow" aria-hidden="true" viewBox="0 0 320 95" fill="none" stroke="currentColor" stroke-linecap="round">
  <defs><radialGradient id="moon"><stop stop-color="#fffcec"/><stop offset=".58" stop-color="#ffebbf"/><stop offset="1" stop-color="#dfab5e"/></radialGradient></defs>
  <circle cx="184" cy="45" r="31" fill="url(#moon)" stroke="none"/>
  <circle cx="184" cy="45" r="35" opacity=".35" stroke-dasharray="1 3"/>
  <g stroke-width="1.3"><path d="M58 53q5-4 10 1 1-5 9-5M82 30q6-2 8 3 3-5 10-4M232 25q6-3 10 2 1-5 8-5"/>
    <path d="M109 63q42 12 98 0l-19 12h-65Z" fill="#5c371c"/>
    <path d="M153 67V19m-25-8 63 41m-69-20 25 18M193 50q-7 10-4 15L133 13Q144 42 132 63q28-5 57 2" fill="#0d373a"/>
    <path d="m122 32 25 18-16 12h-13q7-17 4-30Z" fill="#e1af61"/>
    <path d="M137 19q14 24 1 40 16-3 44 2Z" fill="#fde5b6"/></g>
  <path d="M32 74h74m98 0h85M65 80h125m7 0h48m-154 5h28m14 0h75m7 0h9m-76 4h33" opacity=".75"/>
  <path d="M112 22v7m-3-3.5h6M206 5v6m-3-3h6M252 45v8m-4-4h8M86 66v4m-2-2h4"/>
</svg>`

function waitingSeats(s: Snapshot) {
  const { players, host, swap } = s
  const { seat, options } = s.view
  const count = players.filter((p) => !p.bot).length
  const accepting = swap && swap.to === seat
  const requesting = swap && swap.from === seat
  const side = (index: number) => {
    const ours = seat % 2 === index
    return `<section class="${ours ? 'us' : 'them'}"><h3>${ours ? t('Your team', 'فريقك') : t('Other team', 'الفريق الثاني')}</h3>
    ${players
      .map((p, i) => {
        if (i % 2 !== index) return ''
        const mine = i === seat
        const name = seatName(s, i)
        const role =
          i === host
            ? t('Host', mine ? 'صاحب الطاولة' : 'المضيف')
            : p.bot
              ? t('Bot', 'آلي')
              : !p.connected
                ? t('Away', 'مو متّصل')
                : ''
        const action = mine ? '' : p.bot ? t('Take seat', 'اقعد هني') : t('Swap', 'بدّل')
        return `<button class="waiting-seat${mine ? ' mine' : ''}" ${accepting && i === swap.from ? '' : `data-sit="${i}"`} ${mine || swap ? 'disabled' : ''} title="${name}">
       <span class="seat-face">${portrait(p.avatar)}<b>${i + 1}</b></span>
       <span class="seat-id"><bdi>${name}</bdi>
        <small>${i === host ? icon('Crown') : ''}${role}${role && action ? ' · ' : ''}${action}</small>
       </span></button>`
      })
      .join('')}</section>`
  }
  const choice = accepting
    ? `<bdi>${seatName(s, swap.from)}</bdi> ${t('wants to swap seats.', 'يبي يبدّل معاك.')}`
    : requesting
      ? `${t('Waiting for', 'ناطرين ردّ')} <bdi>${seatName(s, swap.to)}</bdi>`
      : swap
        ? t('Seat swap in progress…', 'قاعدين يبدّلون أماكنهم…')
        : t(
            'Tap a bot to take its seat or a friend to swap.',
            'اضغط على آلي عشان تقعد مكانه، أو على رفيجك عشان تبدّلون.',
          )
  return `<div class="waiting-meta"><strong>${mode(options)} · ${t('First to', 'لي')} ${options.target}</strong>
    <span class="headcount"><bdi dir="ltr">${count} / ${players.length}</bdi> ${t('seats taken', 'على الطاولة')}</span></div>
    <div class="waiting-teams">${side(0)}${side(1)}</div>
    <div class="seat-choice">${choice}
      ${
        accepting || requesting || (swap && seat === host)
          ? `<div>${accepting ? `<button class="outline" data-sit="${swap.from}">${icon('Check')}${t('Accept', 'موافق')}</button>` : ''}
      <button class="outline" data-do="decline">${accepting ? t('Decline', 'لا مشكور') : t('Cancel request', 'إلغي الطلب')}</button></div>`
          : ''
      }
    </div>
    <div class="waiting-actions">
      <button class="quiet-button" data-do="leave-table">${icon('House')}${t('Leave', 'اطلع')}</button>
      ${host === seat ? `<button class="gold" data-do="start-table" ${swap ? 'disabled' : ''}>${icon('Play')}${t('Start game', 'يلا نلعب')}</button>` : `<span>${t('Waiting for the host to start', 'ناطرين صاحب الطاولة يبلّش')}</span>`}
    </div>`
}

let sharedSeats = ''
export function share(s: Snapshot, refreshLanguage = false) {
  const code = s.code!
  const url = urlFor(code)
  const seats = waitingSeats(s)
  // Update only the live seating area. A rejoin can change a portrait even
  // when the headcount stays the same. Copy confirmations and selection stay put.
  if (
    !refreshLanguage &&
    dialog.open &&
    dialog.dataset.id === 'share' &&
    dialog.querySelector<HTMLInputElement>('#link')?.value === url
  ) {
    if (sharedSeats !== seats) {
      const area = dialog.querySelector('#waiting-seats')!
      const active = document.activeElement as HTMLElement | null
      area.innerHTML = seats
      sharedSeats = seats
      if (active?.dataset.sit)
        area
          .querySelector<HTMLButtonElement>(`[data-sit="${active.dataset.sit}"]:enabled`)
          ?.focus({ preventScroll: true })
    }
    return
  }
  sharedSeats = seats
  display(
    'share',
    t('Private table', 'طاولتكم'),
    `<div class="invite-ticket">
      ${inviteQR(url)}
      <div class="invite-code">${dhow}<span>${t('Scan or enter this code', 'صوّر الرمز أو حط هالكود')}</span><h3 lang="en" dir="ltr" class="room-code">${esc(code)}</h3></div>
    </div>
    <div class="invite-tools">
      <input dir="ltr" aria-label="${t('Table link', 'رابط الطاولة')}" readonly value="${esc(url)}" id="link">
      <button class="outline" data-do="copy" autofocus>${icon('Copy')}${t('Copy link', 'انسخ الرابط')}</button>
      ${typeof navigator.share === 'function' ? `<button class="outline" data-do="share">${icon('Share2')}${t('Share', 'دزّه')}</button>` : ''}
    </div>
    <div id="waiting-seats" aria-live="polite">${seats}</div>`,
    false,
  )
}
export function join(profile: Profile, code = '') {
  display(
    'join',
    t('Join a table', 'دش مع ربعك'),
    `
    ${profileEditor(profile, true)}
    <div class="invite-pass">${dhow}
      <label for="code">${t('Enter the 5-character code', 'حط رمز الطاولة من خمس خانات')}</label>
      <input dir="ltr" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" id="code" placeholder="•••••" minlength="5" maxlength="5" value="${code.length === 5 ? esc(code) : ''}">
    </div>
    <button class="gold" data-do="enter">${icon('Users')}${t('Take a seat', 'يلا ندش')}</button>`,
  )
}
export function waiting() {
  display('waiting', t('Saving you a seat…', 'قاعدين نجهّز لك مكان…'), '<div class="spinner"></div>', false)
}
export function rules(s?: Snapshot) {
  display(
    'rules',
    t('How to play', 'شلون نلعب؟'),
    `
    ${guide(s?.view.options ?? { ...defaults, timer: 0 }, ar)}
    <p class="credit">${t('Voices and card sounds made with', 'الأصوات وصوت الورق من')} <a href="https://elevenlabs.io" rel="noreferrer" target="_blank">ElevenLabs</a></p>`,
  )
}
export function reactions() {
  display(
    'react',
    t('Table talk', 'شنو تقول؟'),
    `
    <div class="reactions">${messages.map((_, i) => `<button data-react="${i}">${phrase(i)}</button>`).join('')}</div>`,
  )
}

dialog.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || !(e.target instanceof HTMLInputElement) || e.target.readOnly)
    return
  const action = { profile: 'save', join: 'enter', invite: 'create' }[dialog.dataset.id || '']
  if (action) {
    e.preventDefault()
    dialog.querySelector<HTMLButtonElement>(`[data-do="${action}"]`)?.click()
  }
})
