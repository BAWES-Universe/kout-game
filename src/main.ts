import '@fontsource-variable/dm-sans'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource/aref-ruqaa/arabic-700.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import './style.css'
import './panels.css'
import { $, ar, icon, language, storage, t, toast } from './design'
import { audio } from './audio'
import { dragToPlay } from './touch'
import { observe, download } from './audit'
import { defaults, type Action, type Options, type Suit } from './game/rules'
import { solo } from './solo'
import { enableEffects, locked, paint, resetTable, setCoach, updateClock, updateHeader } from './table'
import * as panel from './panels'
import { lobby, updateVisitor, welcome } from './lobby'
import { cachedCareer, updateCareer, showCareer, badge } from './career'
import type { Seating, Session, Snapshot } from './session'

const dialog = panel.dialog
const initialCode = new URL(location.href).searchParams.get('room')
const base: Options = { ...defaults, timer: 0 }
const guestId = 100 + Math.floor(Math.random() * 900)
const guest = () => t('Guest ', 'ضيف ') + guestId
const profile = {
  name: storage.get('name') || guest(),
  avatar: Number(storage.get('avatar') || (initialCode ? 4 + Math.floor(Math.random() * 4) : 0)),
}
if (!Number.isInteger(profile.avatar) || profile.avatar < 0 || profile.avatar > 7) profile.avatar = 0
let ready = storage.get('ready') === 'true'
let count: 4 | 6 = storage.get('count') === '6' ? 6 : 4
let recent = storage.get('recent')
let intent = ''
let retry: () => void = () => {}
let firstLesson = false
let fromCareer = false
document.body.classList.toggle('quiet', storage.get('quiet') === 'true')
let session: Session | undefined
let state: Snapshot | undefined
let settings = { ...base }
let status: 'connecting' | 'connected' | 'lost' = 'connected'

function paintHome() {
  lobby(profile, ready, count, !!recent, cachedCareer())
}
function home() {
  session?.close()
  session = undefined
  state = undefined
  resetTable()
  dialog.close()
  history.replaceState(null, '', location.pathname)
  document.body.classList.add('at-home')
  audio.scene('title')
  paintHome()
  if (ready && storage.get('played-online')) {
    void updateCareer(profile).then((stats) => {
      if (!state) updateVisitor(profile, ready, stats)
    })
  }
}
function setRecent(code: string | null) {
  recent = code
  storage.set('recent', code || '')
}
function beginTable(tips: boolean) {
  resetTable()
  setCoach(tips)
  state = undefined
  document.body.classList.remove('at-home')
  $('lobby').replaceChildren()
  audio.scene('table')
}
function receive(snapshot: Snapshot) {
  const wasWaiting = state?.lobby && state.code === snapshot.code
  if (snapshot.code && state?.code === snapshot.code) {
    const prior = state
    snapshot.players.forEach((p, seat) => {
      if (prior.players[seat]?.bot && !p.bot && seat !== snapshot.view.seat) {
        toast(p.name + t(' joined', ' دش معانا'))
        audio.play('join')
        audio.say('welcome', profile.avatar)
      }
    })
  }
  if (snapshot.code && snapshot.view.phase === 'end' && recent === snapshot.code) setRecent(null)
  state = snapshot
  if (snapshot.lobby) {
    panel.share(snapshot)
    return
  }
  if (wasWaiting) dialog.close()
  observe(snapshot)
  paint(snapshot)
  if (dialog.open && dialog.dataset.id === 'scores') panel.scores(snapshot)
}
function openSolo(mode: 'new' | 'resume' | 'lesson' = 'new', tips = false) {
  session?.close()
  history.replaceState(null, '', location.pathname)
  dialog.close()
  const local = solo(settings, profile, receive, mode, tips)
  beginTable(local.tips)
  session = local
  status = 'connected'
}
function saveProfile() {
  const field = dialog.open ? dialog.querySelector<HTMLInputElement>('#name') : null
  if (!field) return
  profile.name =
    field.value
      .replace(/[\p{Cc}\p{Cf}<>]/gu, '')
      .trim()
      .slice(0, 20) || profile.name
  const avatar = dialog.querySelector<HTMLElement>('[data-avatar][aria-pressed=true]')
  if (avatar) profile.avatar = Number(avatar.dataset.avatar)
  ready = true
  storage.set('ready', 'true')
  storage.set('name', profile.name)
  storage.set('avatar', String(profile.avatar))
  if (!state) updateVisitor(profile, ready, cachedCareer())
}
async function online(code: string | null, ranked = false) {
  saveProfile()
  panel.waiting()
  const oldSession = session
  let started = false
  try {
    const { connect } = await import('./online')
    const current = await connect(
      code,
      settings,
      profile,
      (s) => {
        if (!started) {
          started = true
          oldSession?.close()
          beginTable(false)
          audio.play('join')
          audio.say('welcome', profile.avatar)
        }
        receive(s)
      },
      (next) => {
        if (next === 'lost' && status === 'connected') toast(t('Reconnecting…', 'لحظة، نردّ نوصل…'))
        if (next === 'connected' && status === 'lost') toast(t('Back at the table', 'ردّيت لطاولتك'))
        status = next
      },
      ranked,
    )
    session = current
    if (!state?.code) throw new Error('Missing room')
    if (state.view.phase !== 'end') setRecent(state.code)
    storage.set('played-online', 'true')
    history.replaceState(null, '', panel.urlFor(state.code))
    if (state.lobby) return
    dialog.close()
    if (!state.ranked) toast(t('You’re in!', 'حيّاك بالديوانية'))
  } catch (error) {
    status = 'connected'
    const reason = String(error)
    if (ranked && reason.includes('Challenge closed')) {
      if (code === recent) setRecent(null)
      if (!state) paintHome()
      panel.display(
        'error',
        t('Challenge changed', 'تغيّر التحدّي'),
        `<p>${t('This didn’t use another chance.', 'ما حسبنا عليك فرصة ثانية.')}</p>
        <button class="gold" data-do="ranked">${t('See challenges', 'شوف التحدّي')}</button>`,
      )
      return
    }
    const started = reason.includes('Table started')
    const missing = reason.includes('Table not found') || started
    if (missing && code === recent) {
      setRecent(null)
      if (!state) paintHome()
    }
    const problem = started
      ? t('The game has started. Join your friends next game.', 'بلّشوا اللعب. دش معاهم اللعبة الياية.')
      : reason.includes('Table full')
      ? t('All seats are taken.', 'الطاولة فل، ما بقى مكان.')
      : missing
        ? t('Check the code. This table may have closed.', 'تأكّد من الرمز، يمكن سكّروا الطاولة.')
        : t(
            'We couldn’t connect. Try again or play a practice game.',
            'ما قدرنا نتّصل. جرّب مرّة ثانية أو العب بروحك.',
          )
    retry = () => {
      if (code && missing) panel.join(profile, code)
      else void online(code, ranked)
    }
    panel.display(
      'error',
      t('Can’t join yet', 'ما قدرنا ندش'),
      `<p>${problem}</p><button class="gold" data-do="retry">${t('Try again', 'جرّب مرّة ثانية')}</button><button class="outline" data-do="quick">${t('Play solo', 'العب بروحك')}</button>`,
    )
  }
}
function reportError() {
  audio.play('error')
  toast(t('Wait for your turn', 'نطر دورك شوي'))
}
async function arrange(action: Seating) {
  if (!state?.lobby || !session?.arrange) return
  try {
    await session.arrange(action)
    if (action.type === 'leave') {
      setRecent(null)
      home()
    }
  } catch {
    if (state?.lobby) toast(t('Seats changed. Try again.', 'تغيّرت الأماكن، جرّب مرّة ثانية'))
  }
}
async function act(a: Action) {
  if (locked() || status !== 'connected') return
  try {
    await session?.act(a)
  } catch {
    reportError()
  }
}
function showSetup(friends: boolean) {
  saveProfile()
  panel.setup(settings, profile, friends)
}
function challenge() {
  const previous = cachedCareer()
  const label = (active: boolean) =>
    active ? t('Continue challenge', 'كمّل التحدّي') : t('Take the challenge', 'قدّها!')
  panel.display(
    'challenge',
    t('Ranked challenge', 'تحدّي الصدارة'),
    `<div class="challenge">
    ${badge(previous?.player.level || 1)}
    <h3>${t('Bo 4 · First to 31', 'بو أربعة · لي 31')}</h3>
    <p>${t('Team up with an expert against two more. Each win in your first five deals of the day earns 10 ranking points.', 'معاك لعيب وضدّكم لعيبين من العيار الثقيل. كل توزيعة تفوز فيها من أول خمس باليوم تعطيك 10 نقاط للصدارة.')}</p>
    <small id="allowance">${t('New deals at midnight in Kuwait', 'تتجدّد الفرص الساعة 12 بالليل بتوقيت الكويت')}</small>
    <button class="gold" data-do="start-ranked" disabled>${t('Just a moment…', 'لحظة…')}</button>
    <button class="quiet-button" data-do="leaders">${icon('Medal')}${t('Rankings', 'شوف الترتيب')}</button></div>`,
  )
  const button = dialog.querySelector<HTMLButtonElement>('[data-do=start-ranked]')!
  void updateCareer(profile).then((data) => {
    if (!button.isConnected || !dialog.open || dialog.dataset.id !== 'challenge') return
    button.disabled = false
    if (!data) {
      button.dataset.do = 'ranked'
      button.textContent = t('Try again', 'جرّب مرّة ثانية')
      return
    }
    button.dataset.match = data.active ?? ''
    button.textContent = label(!!data.active)
    $('allowance').textContent = data.remaining
      ? t(`${data.remaining} of 5 scoring deals left today`, `باقي لك ${data.remaining} من 5 فرص اليوم`)
      : t(
          'New deals earn XP only until midnight in Kuwait',
          'التوزيعات اليديدة عليها خبرة بس لي الساعة 12 بالليل بتوقيت الكويت',
        )
  })
}
function switchLanguage() {
  language(!ar)
  audio.languageChanged()
  if (!ready && !storage.get('name')) profile.name = guest()
  if (state?.lobby) panel.share(state, true)
  else if (state) paint(state, true)
  else paintHome()
}
async function handle(action: string, match?: string) {
  if (
    !ready &&
    ['quick', 'learn', 'invite', 'ranked', 'new', 'identity', 'link', 'resume'].includes(action)
  ) {
    intent = action
    welcome(profile, intent, false)
    return
  }
  switch (action) {
    case 'identity':
      intent = action
      welcome(profile, intent, ready)
      break
    case 'link-language': {
      const name = dialog.querySelector<HTMLInputElement>('#name')!.value
      const avatar = dialog.querySelector<HTMLElement>('[data-avatar][aria-pressed=true]')!.dataset.avatar
      switchLanguage()
      welcome({ ...profile, avatar: Number(avatar) }, 'link', ready)
      dialog.querySelector<HTMLInputElement>('#name')!.value = name
      break
    }
    case 'welcome': {
      firstLesson = !!dialog.querySelector<HTMLInputElement>('#with-tips')?.checked
      saveProfile()
      const next = intent
      intent = ''
      dialog.close()
      if (next !== 'identity') await handle(next)
      break
    }
    case 'home':
      home()
      break
    case 'resume':
      if (recent) await online(recent)
      else openSolo('resume')
      break
    case 'learn':
      settings = { ...base, players: count, difficulty: 'easy', target: 31 }
      openSolo('lesson', true)
      break
    case 'quick':
      settings = { ...base, players: count }
      openSolo('new', firstLesson)
      firstLesson = false
      break
    case 'again':
      if (!state) break
      settings = { ...state.view.options }
      if (state.code) await online(null, !!state.ranked)
      else openSolo(session?.lesson ? 'lesson' : 'new')
      break
    case 'skip-coach':
      session?.dismissTips?.()
      setCoach(false)
      break
    case 'career':
      showCareer(profile)
      break
    case 'leaders':
      showCareer(profile, 'overall')
      break
    case 'ranked':
      challenge()
      break
    case 'start-ranked':
      await online(match || null, true)
      break
    case 'retry':
      retry()
      break
    case 'link':
      if (initialCode) await online(initialCode)
      break
    case 'language':
      switchLanguage()
      if (dialog.open && !state?.lobby) panel.menu(state, profile)
      break
    case 'menu':
      panel.menu(state, profile)
      break
    case 'profile':
      fromCareer = dialog.open && dialog.dataset.id === 'career'
      panel.profilePanel(profile)
      break
    case 'save':
      saveProfile()
      if (fromCareer) showCareer(profile)
      else panel.menu(state, profile)
      break
    case 'motion':
      storage.set('quiet', String(document.body.classList.toggle('quiet')))
      panel.menu(state, profile)
      break
    case 'music':
      audio.setMusic(!audio.music)
      panel.menu(state, profile)
      break
    case 'voice':
      audio.setVoice(!audio.voice)
      panel.menu(state, profile)
      break
    case 'sound':
      audio.setEnabled(!audio.enabled)
      if (state) updateHeader(state)
      else paintHome()
      if (dialog.open) panel.menu(state, profile)
      break
    case 'new':
      settings = state ? { ...state.view.options } : { ...base, players: count }
      showSetup(false)
      break
    case 'start-table':
      await arrange({ type: 'start' })
      break
    case 'decline':
      await arrange({ type: 'decline' })
      break
    case 'leave-table':
      await arrange({ type: 'leave' })
      break
    case 'invite':
      settings = state ? { ...state.view.options } : { ...base, players: count }
      showSetup(true)
      break
    case 'friends':
      showSetup(true)
      break
    case 'join':
      panel.join(profile)
      break
    case 'create':
      await online(null)
      break
    case 'enter': {
      const input = $('code') as HTMLInputElement
      // Arabic and Persian digits share their low nibble with the decimal value.
      const code = input.value.trim().replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
      if (/^[2-9A-HJ-NP-Z]{5}$/i.test(code)) await online(code.toUpperCase())
      else {
        input.setCustomValidity(
          t('Enter the 5 letters or numbers on your invite.', 'حط رمز الطاولة اللي بالدعوة، خمس خانات.'),
        )
        input.reportValidity()
        input.oninput = () => input.setCustomValidity('')
      }
      break
    }
    case 'copy':
      if (!state?.code || state.ranked) break
      try {
        await navigator.clipboard.writeText(panel.urlFor(state.code))
        const button = dialog.querySelector('[data-do=copy]')
        if (button) button.textContent = t('Link copied!', 'نسخنا الرابط!')
      } catch {
        const input = $('link') as HTMLInputElement
        input?.select()
        document.execCommand('copy')
      }
      break
    case 'share':
      if (state?.code && !state.ranked)
        await navigator.share({ title: t('Kout', 'كوت'), url: panel.urlFor(state.code) }).catch(() => {})
      break
    case 'scores':
      if (state) panel.scores(state)
      break
    case 'audit':
      if (state) download(state)
      break
    case 'react':
      panel.reactions()
      break
    case 'rules':
      panel.rules(state)
      break
    case 'solo':
      saveProfile()
      openSolo()
      break
    case 'next':
      await act({ type: 'next' })
      break
    case 'close':
      dialog.close()
      break
  }
}

dialog.addEventListener('cancel', (e) => {
  if (dialog.dataset.id === 'waiting' || state?.lobby) e.preventDefault()
})
dialog.addEventListener('change', (e) => {
  const select = e.target as HTMLSelectElement
  if (!select.dataset.key) return
  const value = select.value
  const parsed =
    value === 'true' || value === 'false' ? value === 'true' : Number.isNaN(+value) ? value : +value
  settings = { ...settings, [select.dataset.key]: parsed }
  showSetup(dialog.dataset.id === 'invite')
})
document.addEventListener('pointerdown', enableEffects, { once: true })
document.addEventListener('click', async (event) => {
  const target = event.target as Element
  if (target === dialog && dialog.dataset.id !== 'waiting' && !state?.lobby) {
    const rect = dialog.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close()
    return
  }
  const button = target.closest('button')
  if (!button) return
  const d = button.dataset
  if (d.sit !== undefined) {
    audio.play('chip')
    await arrange({ type: 'sit', seat: Number(d.sit) })
    return
  }
  if (d.card) {
    if (button.classList.contains('playable')) {
      audio.play('slide')
      await act({ type: 'play', card: d.card })
    } else if (button.classList.contains('illegal')) {
      audio.play('error')
      toast(
        state?.view.trick.length
          ? t('Play the same suit', 'نزّل من نفس النوع')
          : t('You can’t lead that joker yet', 'مو الحين، خلّه عندك'),
      )
    } else if (!locked()) {
      button.classList.toggle('lifted')
      audio.play('slide')
    }
    return
  }
  if (d.mode) {
    count = d.mode === '6' ? 6 : 4
    storage.set('count', String(count))
    audio.play('chip')
    document
      .querySelectorAll<HTMLElement>('[data-mode]')
      .forEach((el) => el.setAttribute('aria-pressed', String(el === button)))
    return
  }
  if (d.avatar) audio.play('portrait')
  else if (d.do === 'scores') audio.play('score')
  else if (d.do === 'invite' || d.do === 'share' || d.do === 'create') audio.play('invite')
  else if (d.do === 'ranked') audio.play('ranked')
  else if (d.do === 'menu' || d.do === 'new' || d.do === 'identity' || d.do === 'quick') audio.play('open')
  else if (d.do !== 'career' && d.do !== 'leaders') audio.play('ui')
  if (d.bid) await act({ type: 'bid', bid: +d.bid })
  if (d.trump) await act({ type: 'trump', suit: d.trump as Suit })
  if (d.do) await handle(d.do, d.match)
  if (d.players) {
    settings = { ...settings, players: d.players === '6' ? 6 : 4, old: d.players === '0' }
    showSetup(dialog.dataset.id === 'invite')
  }
  if (d.avatar) {
    document.querySelectorAll('.profiles button').forEach((el) => {
      el.classList.toggle('selected', el === button)
      el.setAttribute('aria-pressed', String(el === button))
    })
  }
  if (d.react) {
    dialog.close()
    try {
      await session?.react(+d.react)
    } catch {
      reportError()
    }
  }
})
dragToPlay($('hand'), (card) => void act({ type: 'play', card }))
setInterval(updateClock, 250)

dialog.addEventListener('keydown', (e) => {
  if (
    dialog.dataset.id === 'welcome' &&
    e.key === 'Enter' &&
    !e.isComposing &&
    e.target instanceof HTMLInputElement
  ) {
    e.preventDefault()
    dialog.querySelector<HTMLButtonElement>('[data-do=welcome]')?.click()
  }
})
audio.scene('title')
paintHome()
if (initialCode) void handle('link')
else if (ready && storage.get('played-online'))
  void updateCareer(profile).then((stats) => {
    if (!state) updateVisitor(profile, ready, stats)
  })
