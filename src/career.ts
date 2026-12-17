import './career.css'
import { audio } from './audio'
import { esc, icon, portrait, t, toast } from './design'
import { dialog, display } from './panels'
import type { Profile, Snapshot } from './session'
import {
  achievements,
  dailyDeals,
  dailyWinPoints,
  levelSize,
  type Achievement,
  type Career,
  type Entry,
  type Stats,
} from './game/progress'
import { badge, medal, rankStory, rankTitle, rewardIcon, tiers } from './medals'
export { badge, rankTitle }

type Board = 'overall' | 'weekly' | 'friends'
type Page = 'profile' | 'awards' | Board
const nameOf = (tab: Page) =>
  ({
    profile: t('My profile', 'ملفّي'),
    awards: t('Badges', 'أوسمتي'),
    overall: t('All-time', 'الكل'),
    weekly: t('This week', 'هالأسبوع'),
    friends: t('Friends', 'ربعي'),
  })[tab]
const levelOf = (n: number) => t('Level ', 'مستوى ') + n
const awardNames = () =>
  ({
    debut: [t('First sail', 'أول طلعة'), t('Finish your first deal', 'خلّص أول توزيعة')],
    win: [t('First victory', 'بداية خير'), t('Win a match', 'فز بلعبة')],
    caller: [t('True to your word', 'قدّها'), t('Make 10 calls', 'ييب طلبك 10 مرّات')],
    sweep: [t('Bawan', 'باون يا بطل'), t('Call Bawan and make it', 'اطلب باون وييبه')],
    kout: [t('Kout', 'كوت عليهم'), t('Win by Kout', 'خلّص اللعبة بكوت')],
    streak: [t('Three in a row', 'ثلاث ورا بعض'), t('Win 3 matches in a row', 'فز ثلاث مرّات ورا بعض')],
    circle: [t('Good company', 'لمّة ربع'), t('Finish a deal with a friend', 'كمّل توزيعة مع رفيجك')],
    veteran: [t('Table regular', 'راعي الديوانية'), t('Finish 100 deals', 'كمّل 100 توزيعة')],
  }) satisfies Record<Achievement, [string, string]>

// No scores in local storage. A profile load can overlap an invite or a game,
// so only a response for the current request may replace the last server view.
let last: Career | null = null
let inflight: Promise<Career | null> | undefined
let requestFor = ''
let settlement = ''
export function cachedCareer() {
  return last
}
export function updateCareer(profile: Profile): Promise<Career | null> {
  const identity = { name: profile.name, avatar: profile.avatar }
  const key = JSON.stringify(identity)
  if (inflight && key === requestFor) return inflight
  requestFor = key
  const startedAt = settlement
  const load: Promise<Career | null> = import('./online/career')
    .then(({ fetchCareer }) => fetchCareer(identity))
    .catch(() => null)
    .then((result) => {
      if (inflight !== load) {
        // A profile already open at settlement also needs the new record.
        if (startedAt !== settlement && requestFor === key) return inflight ?? last ?? updateCareer(identity)
        return null
      }
      last = result
      inflight = undefined
      return result
    })
  inflight = load
  return load
}

// Called by the table on settlement. All the figures here are server deltas.
export function awardLine(snapshot: Snapshot) {
  const r = snapshot.reward
  if (!r) return ''
  // Invalidate once per deal. Reactions on the same result must not cancel a
  // fresh profile request or bring back the previous share card.
  const deal = snapshot.view.commitment + '/' + snapshot.view.round
  if (deal !== settlement) {
    settlement = deal
    last = null
    inflight = undefined
  }
  if (!r.xp && !r.points && !r.achievements.length) return ''
  const unlocked = r.achievements.at(-1)
  const levelUp = r.level > r.previousLevel
  const promoted = rankTitle(r.level) !== rankTitle(r.previousLevel)
  const title = levelUp
    ? `${promoted ? rankTitle(r.level) : levelOf(r.level)} ↑`
    : r.achievements.length > 1
      ? t(
          r.achievements.length + ' badges',
          r.achievements.length === 2 ? 'وسامين' : r.achievements.length + ' أوسمة',
        )
      : unlocked
        ? awardNames()[unlocked][0]
        : ''
  const details = [
    r.xp ? `<span><bdi dir="ltr">+${r.xp}</bdi> ${t('XP', 'خبرة')}</span>` : '',
    r.points ? `<span><bdi dir="ltr">+${r.points}</bdi> ${t('pts', 'نقاط')}</span>` : '',
  ]
  return `<button data-do="career" class="career-reward${levelUp ? ' cr-rise' : ''}">
    ${rewardIcon(unlocked && !levelUp ? unlocked : r.level)}
    ${title ? `<b>${title}</b>` : ''}${details.join('')}${icon('ChevronRight')}
  </button>`
}

function journey(p: Stats) {
  const progress = p.xp % levelSize
  const next = tiers.find((rank) => rank.at > p.level)
  const remaining = levelSize - progress
  const towards = next && next.at === p.level + 1 ? rankTitle(next.at) : levelOf(p.level + 1)
  return `<details class="cr-level" data-section="level">
    <summary>${badge(p.level)}
      <span class="cr-meter">
        <span><b>${rankTitle(p.level)}</b> ${levelOf(p.level)}</span>
        <progress value="${progress}" max="${levelSize}" aria-label="${t('Level progress', 'خبرتك')}"></progress>
        <small>${t(`${remaining} XP to ${towards}`, `باقي لك ${remaining} خبرة وتوصل ${towards}`)}</small>
      </span>${icon('ChevronDown')}</summary>
    <div class="cr-tiers">${tiers.map((tier) => `<div class="${tier.at <= p.level ? 'cr-open' : ''}" ${rankTitle(tier.at) === rankTitle(p.level) ? 'aria-current="step"' : ''}>${badge(tier.at)}<b>${rankTitle(tier.at)}</b><small>${tier.at}</small></div>`).join('')}</div>
    <p><strong>${rankStory(p.level)}</strong><br>${t('Play with friends or in the daily challenge. Earn 10 XP per deal, 5 more for winning it and 10 for winning the game. Your first 20 deals count each day.', 'مع ربعك أو بتحدّي اليوم، لك 10 خبرة عالتوزيعة. إذا فزت فيها تزيد 5، وإذا فزت باللعبة تزيد 10. نحسب لك أول 20 توزيعة باليوم.')}</p>
    </details>`
}
function stat(value: string | number, name: string) {
  return `<div><bdi dir="ltr">${value}</bdi><span>${name}</span></div>`
}
function playerCard(p: Stats | undefined, profile: Profile) {
  return `<section class="cr-identity">
    <button data-do="profile" aria-label="${t('Edit name and portrait', 'غيّر اسمك وصورتك')}">${icon('Pencil')}</button>
    <div>${portrait(profile.avatar)}</div>
    <h3><bdi>${esc(profile.name)}</bdi></h3>
    ${p ? `<button data-cr-share aria-label="${t('Share player card', 'شارك بطاقتك')}">${icon('Share2')}</button>` : ''}
    </section>
    ${
      p
        ? `<div class="cr-stats">
      ${stat(p.played, t('Matches', 'لعبت'))}
      ${stat(p.wins, t('Wins', 'فزت'))}
      ${stat(p.played ? Math.round((100 * p.wins) / p.played) + '%' : '—', t('Win rate', 'نسبة الفوز'))}
    </div>${journey(p)}
    <div class="cr-more">
      ${stat(p.tricks, t('Hands taken', 'لمّاتك'))}
      ${stat(p.made + ' / ' + p.bids, t('Calls made', 'طلباتك اللي يبتها'))}
      ${stat(p.best, t('Best win streak', 'أكثر فوز ورا بعض'))}
      ${stat(p.deals, t('Deals', 'توزيعاتك'))}
      ${stat(p.bawan, t('Bawan', 'باون'))}
      ${stat(p.kout, t('Kout', 'كوت'))}
    </div>
    <button data-cr-open="awards" class="cr-link">${nameOf('awards')} <span class="cr-collection">${p.achievements.slice(-3).map(medal).join('')}</span><bdi dir="ltr">${p.achievements.length} / ${achievements.length}</bdi>${icon('ChevronRight')}</button>
    <p class="cr-note">${t('Keep your progress by using this browser. Clearing site data loses your profile.', 'ردّ لنا من نفس المتصفّح. إذا مسحت بيانات الموقع يضيع ملفّك.')}</p>`
        : ''
    }`
}
function awardShelf(p: Stats | undefined) {
  const copy = awardNames()
  const earned = p?.achievements
  const goals: Partial<Record<Achievement, [number, number]>> = {
    caller: [p?.made ?? 0, 10],
    streak: [p?.streak ?? 0, 3],
    veteran: [p?.deals ?? 0, 100],
  }
  return `<div class="cr-count">
    <b>${t('Your collection', 'مجموعتك')}</b>${earned ? `<bdi dir="ltr">${earned.length} / ${achievements.length}</bdi>` : ''}
    </div>
    <div class="cr-shelf">${achievements
      .map((id) => {
        const owned = earned?.includes(id)
        const goal = !owned && p && goals[id]
        const [title, description] = copy[id]
        return `<section class="${owned ? 'cr-open' : ''}">
        <div>${medal(id)}${owned ? `<span aria-label="${t('Earned', 'خذيت الوسام')}">${icon('Check')}</span>` : ''}</div>
        <b>${title}</b>
        <small>${description}</small>
        ${goal ? `<span class="cr-goal"><progress value="${goal[0]}" max="${goal[1]}" aria-label="${title}"></progress><bdi dir="ltr">${goal[0]} / ${goal[1]}</bdi></span>` : ''}
      </section>`
      })
      .join('')}</div>
    <p class="cr-note">${t('Collect badges with friends or in the daily challenge.', 'تجمع الأوسمة مع ربعك أو بتحدّي اليوم.')}</p>`
}

function row(entry: Entry) {
  const { rank, name, avatar, points, me, level } = entry
  return `<li class="${me ? 'cr-me' : ''}">
    <bdi class="cr-place" dir="ltr" data-rank="${rank}">${rank}</bdi>
    <span class="cr-face">${portrait(avatar)}${rank === 1 ? icon('Crown') : ''}</span>
    <div class="cr-user"><bdi>${esc(name)}</bdi><small>${rankTitle(level)} · ${levelOf(level)}</small></div>
    ${me ? `<em>${t('You', 'أنت')}</em>` : ''}
    <strong>${points}</strong>
  </li>`
}
function board(tab: Board, career: Career | null) {
  const rows = career?.[tab === 'overall' ? 'all' : tab] ?? []
  const mine = rows.find((entry) => entry.me)
  const points = tab === 'weekly' ? career?.player.weekly : career?.player.points
  const friends = tab === 'friends'
  const explainer = {
    overall: t('All your daily challenge points.', 'مجموع نقاطك من كل التحدّيات.'),
    weekly: t('Resets every Sunday at midnight, Kuwait time.', 'نبلّش من يديد مع بداية الأحد بتوقيت الكويت.'),
    friends: t(
      'Compare all-time points with people you’ve played with.',
      'قارن مجموع نقاطك باللي لعبوا معاك.',
    ),
  }[tab]
  return `<div class="cr-board-nav">${(['overall', 'weekly', 'friends'] as const).map((item) => `<button data-career="${item}" aria-pressed="${tab === item}">${nameOf(item)}</button>`).join('')}</div>
    ${
      career
        ? `<div class="cr-overview">
      ${stat(mine ? '#' + mine.rank : '—', t('Your place', 'مركزك'))}
      ${stat(points ?? 0, t('Your points', 'نقاطك'))}
    </div>
    <p class="cr-note">${explainer}</p>
    ${
      rows.length
        ? `<div class="cr-columns"><span>#</span><span>${t('Player', 'اللاعب')}</span><span>${t('Points', 'النقاط')}</span></div>
      <ol class="cr-ladder">${rows.map(row).join('')}</ol>`
        : `<section class="cr-empty">${medal(friends ? 'circle' : 'win')}
      <h3>${friends ? t('Bring the crew', 'وين ربعك؟') : t('First place is open', 'الصدارة تنطرك')}</h3>
      <p>${friends ? t('Finish a deal together and you’ll see each other here.', 'خلّصوا توزيعة مع بعض وتلقون أساميكم هني.') : t('Win a deal in the daily challenge to claim your spot.', 'فز بتوزيعة بتحدّي اليوم عشان ينكتب اسمك هني.')}</p>
      ${friends ? `<button class="outline" data-do="invite">${icon('UserRoundPlus')}${t('Invite friends', 'اعزم ربعك')}</button>` : ''}
    </section>`
    }`
        : ''
    }`
}

export function dailyPearls(remaining: number) {
  const label = t(
    `${remaining} of ${dailyDeals} scoring deals left today`,
    `باقي لك ${remaining} من ${dailyDeals} فرص اليوم`,
  )
  return `<span class="cr-fives" role="img" aria-label="${label}">${Array.from(
    { length: dailyDeals },
    (_, i) => `<i class="${i < remaining ? 'cr-live' : ''}"></i>`,
  ).join('')}</span>`
}
const dailyRules = () =>
  t(
    `Each win in your first ${dailyDeals} deals of the day earns ${dailyWinPoints} points.`,
    `لك ${dailyWinPoints} نقاط على كل فوز من أول ${dailyDeals} توزيعات باليوم.`,
  )
const dailyReset = () =>
  t('New scoring deals at midnight in Kuwait.', 'تتجدّد فرصك الساعة 12 بالليل بتوقيت الكويت.')

// Fetch the reservation immediately before the player confirms. Never trust
// the last viewed profile to decide which match to create or resume.
export function challenge(profile: Profile) {
  const hero = (c: Career | null) => {
    const level = c?.player.level
    const place = c?.weekly.find((entry) => entry.me)?.rank
    return `<div class="daily-crest">
      ${stat(place ? '#' + place : '—', t('This week', 'هالأسبوع'))}
      <div>${level ? badge(level) : icon('Trophy')}<b>${level ? rankTitle(level) : ''}</b></div>
      ${stat(c?.player.weekly ?? '—', t('Points', 'نقاطك'))}
    </div>`
  }
  display(
    'challenge',
    t('Daily challenge', 'تحدّي اليوم'),
    `<div class="challenge">
    <div data-daily-head>${hero(cachedCareer())}</div>
    <h3>${t('Bo 4 · First to 31', 'بو أربعة · لي 31')}</h3>
    <p>${t('One expert on your side, two against you.', 'معاك لعيب وضدّكم اثنين من العيار الثقيل.')} ${dailyRules()}</p>
    <div id="allowance" aria-live="polite"></div>
    <small>${dailyReset()}</small>
    <button class="gold" data-do="start-ranked" disabled>${t('Just a moment…', 'لحظة…')}</button>
    <button class="quiet-button" data-do="leaders">${icon('Medal')}${t('Leaders', 'الصدارة')}</button></div>`,
  )
  const button = dialog.querySelector<HTMLButtonElement>('[data-do=start-ranked]')!
  void updateCareer(profile).then((data) => {
    if (!button.isConnected || !dialog.open || dialog.dataset.id !== 'challenge') return
    button.disabled = false
    const allowance = dialog.querySelector<HTMLElement>('#allowance')!
    if (!data) {
      allowance.textContent = t('No connection', 'ما قدرنا نتّصل')
      button.dataset.do = 'ranked'
      button.textContent = t('Try again', 'جرّب مرّة ثانية')
      return
    }
    dialog.querySelector<HTMLElement>('[data-daily-head]')!.innerHTML = hero(data)
    button.dataset.match = data.active ?? ''
    button.textContent = data.active
      ? t('Resume challenge', 'كمّل التحدّي')
      : data.remaining
        ? t('Take the challenge', 'قدّها!')
        : t('Play without points', 'العب من غير نقاط')
    allowance.innerHTML = `${dailyPearls(data.remaining)}
      <b>${
        data.remaining
          ? t(
              `${data.remaining} of ${dailyDeals} deals left today`,
              `باقي لك ${data.remaining} من ${dailyDeals} فرص اليوم`,
            )
          : t('New deals won’t earn points today', 'خلصت فرص اليوم، تقدر تكمّل من غير نقاط')
      }</b>`
  })
}
function dailyCard(c: Career) {
  const label = c.active ? t('Resume challenge', 'كمّل التحدّي') : t('Play challenge', 'دش التحدّي')
  return `<div class="cr-challenge">
    <div><b>${t('Deals left today', 'باقي لك اليوم')}</b>${dailyPearls(c.remaining)}</div>
    <button class="gold" data-do="ranked">${icon('Spade')}${label}</button>
    <p>${c.remaining ? dailyRules() : dailyReset()}</p>
  </div>`
}
function offline() {
  return `<div class="cr-empty">
    ${icon('WifiOff')}
    <h3>${t('Can’t reach the table', 'ما قدرنا نتّصل')}</h3>
    <p>${t('Reconnect for your stats and rankings. You can still play a practice game.', 'ردّ اتّصل عشان تشوف أرقامك وترتيبك. تقدر تتدرّب الحين.')}</p>
    <button data-cr-retry class="outline">${t('Try again', 'جرّب مرّة ثانية')}</button>
  </div>`
}

let watcher: AbortController | undefined
export function showCareer(profile: Profile, tab: Page = 'profile') {
  const boards = (key: Page) => key !== 'profile' && key !== 'awards'
  const ranks = t('Leaders', 'الصدارة')
  let data = last?.player.name === profile.name && last.player.avatar === profile.avatar ? last : null
  let loading = true
  const nav = (key: Page, title: string) => {
    const symbol = key === 'profile' ? 'Spade' : key === 'awards' ? 'Medal' : 'Trophy'
    return `<button ${boards(tab) && key === 'overall' ? 'data-cr-open' : 'data-career'}="${key}" aria-pressed="${key === 'overall' ? boards(tab) : key === tab}">${icon(symbol)}${title}</button>`
  }
  function paint() {
    const title = boards(tab) ? ranks : nameOf(tab)
    const markup =
      tab === 'profile'
        ? playerCard(data?.player, profile)
        : tab === 'awards'
          ? awardShelf(data?.player)
          : board(tab, data)
    display(
      'career',
      title,
      `<div class="career" data-ready="${!!data}" aria-busy="${loading}">
      ${!data ? (loading ? '<div class="spinner" role="status"></div>' : offline()) : ''}
      ${markup}
      ${data && boards(tab) ? dailyCard(data) : ''}
    </div>`,
      true,
      `<nav class="cr-tabs">${nav('profile', nameOf('profile'))}${nav('awards', nameOf('awards'))}${nav('overall', ranks)}</nav>`,
    )
  }
  const open = () => dialog.open && dialog.dataset.id === 'career'
  watcher?.abort()
  const signal = new AbortController()
  watcher = signal
  const stop = () => signal.abort()
  dialog.addEventListener(
    'close',
    () => {
      if (!dialog.open) stop()
    },
    { signal: signal.signal },
  )
  const refresh = async () => {
    const result = await updateCareer(profile)
    if (!signal.signal.aborted && open()) {
      data = result
      loading = false
      paint()
    }
  }
  function cue() {
    audio.play(tab === 'profile' ? 'profile' : tab === 'awards' ? 'award' : 'leaders')
  }
  dialog.addEventListener(
    'click',
    async (e) => {
      if (!open()) {
        stop()
        return
      }
      const btn = (e.target as Element).closest('button')
      if (!btn) return
      if (btn.dataset.do) {
        stop()
        return
      }
      e.stopPropagation()
      if (btn.dataset.career || btn.dataset.crOpen) {
        const next = (btn.dataset.career || btn.dataset.crOpen) as Page
        const sameBoard = boards(tab) && boards(next)
        tab = next
        if (sameBoard) audio.play('ui')
        else cue()
        paint()
        dialog.querySelector('.content')!.scrollTop = 0
        dialog
          .querySelector<HTMLButtonElement>(`button[data-career="${tab}"]`)
          ?.focus({ preventScroll: true })
      } else if (btn.hasAttribute('data-cr-retry')) {
        audio.play('ui')
        loading = true
        paint()
        await refresh()
      } else if (data && btn.hasAttribute('data-cr-share')) {
        audio.play('ui')
        btn.disabled = true
        try {
          const { shareCard } = await import('./shareCard')
          await shareCard(data.player)
        } catch (e) {
          if (!(e instanceof DOMException && e.name === 'AbortError'))
            toast(t('Couldn’t save your card', 'ما قدرنا نحفظ بطاقتك'))
        } finally {
          btn.disabled = false
        }
      }
    },
    { signal: signal.signal },
  )
  paint()
  cue()
  void refresh()
}
