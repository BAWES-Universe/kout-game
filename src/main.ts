import '@fontsource-variable/dm-sans'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource/aref-ruqaa/arabic-700.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import './style.css'
import './panels.css'
import { $, ar, language, storage, t, toast } from './design'
import { audio } from './audio'
import { dragToPlay } from './touch'
import { observe, download } from './audit'
import { defaults, type Action, type Options, type Suit } from './game/rules'
import { hasSave, solo } from './solo'
import { enableEffects, locked, paint, updateClock, updateHeader } from './table'
import * as panel from './panels'
import type { Session, Snapshot } from './session'

const dialog = panel.dialog
const initialCode = new URL(location.href).searchParams.get('room')
const base: Options = { ...defaults, timer: 0 }
const profile = {
  name: storage.get('name') || t('Guest ', 'ضيف ') + (100 + Math.floor(Math.random() * 900)),
  avatar: Number(storage.get('avatar') || (initialCode ? 4 + Math.floor(Math.random() * 4) : 0)),
}
storage.set('name', profile.name)
storage.set('avatar', String(profile.avatar))
document.body.classList.toggle('quiet', storage.get('quiet') === 'true')
let session: Session | undefined
let state: Snapshot
let settings = { ...base }
let status: 'connecting' | 'connected' | 'lost' = 'connected'
function receive(snapshot: Snapshot) {
  if (snapshot.code && state?.code === snapshot.code) {
    snapshot.players.forEach((p, seat) => {
      if (state.players[seat]?.bot && !p.bot && seat !== snapshot.view.seat) {
        toast(p.name + t(' joined', ' دخل الطاولة'))
        audio.say('welcome', profile.avatar)
      }
    })
  }
  state = snapshot
  observe(snapshot)
  paint(snapshot)
  if (dialog.open && dialog.dataset.id === 'share' && snapshot.code) panel.share(snapshot)
  if (dialog.open && dialog.dataset.id === 'scores') panel.scores(snapshot)
}
function openSolo(resume: boolean) {
  session?.close()
  history.replaceState(null, '', location.pathname)
  dialog.close()
  session = solo(settings, profile, receive, resume)
  status = 'connected'
}
function saveProfile() {
  profile.name =
    ($('name') as HTMLInputElement | null)?.value.trim().replace(/[\p{Cc}\p{Cf}<>]/gu, '') || profile.name
  storage.set('name', profile.name)
  storage.set('avatar', String(profile.avatar))
}
async function online(code: string | null) {
  saveProfile()
  panel.waiting()
  const oldSession = session
  try {
    const { connect } = await import('./online')
    const current = await connect(
      code,
      settings,
      profile,
      (s) => {
        if (session === oldSession) {
          oldSession?.close()
          audio.say('welcome', profile.avatar)
        }
        receive(s)
      },
      (statusNext) => {
        if (statusNext === 'lost' && status === 'connected')
          toast(t('Connection lost. Reconnecting…', 'انقطع الاتصال، قاعدين نرجع…'))
        if (statusNext === 'connected' && status === 'lost') toast(t('Back at the table', 'رجعت للطاولة'))
        status = statusNext
      },
    )
    session = current
    history.replaceState(null, '', panel.urlFor(state.code!))
    dialog.close()
    if (!code) panel.share(state)
    else toast(t('You’re seated', 'حيّاك بالديوانية'))
  } catch (e) {
    status = 'connected'
    if (!state) openSolo(hasSave())
    const reason = String(e)
    const problem = reason.includes('Table full')
      ? t('Every seat is taken.', 'كل المقاعد محجوزة.')
      : reason.includes('Table not found')
        ? t('Check the code. This table may have closed.', 'تأكد من الرمز، يمكن الطاولة سكّرت.')
        : t(
            'The game server is unavailable. You can retry or play solo.',
            'السيرفر مو متصل. جرّب مرة ثانية أو العب فردي.',
          )
    panel.display(
      'error',
      t('Couldn’t join', 'تعذّر الدخول'),
      `<p>${problem}</p><button class="gold" data-do="${code ? 'join' : 'invite'}">${t('Try again', 'حاول مرة ثانية')}</button><button class="outline" data-do="solo">${t('Play solo', 'العب فردي')}</button>`,
    )
  }
}
function reportError() {
  audio.play('error')
  toast(t('Move unavailable. Check whose turn it is.', 'ما تقدر تلعب الحين. تأكد دور منو.'))
}
async function act(a: Action) {
  if (locked() || status !== 'connected') return
  try {
    await session?.act(a)
  } catch {
    reportError()
  }
}
function showSetup(online: boolean) {
  saveProfile()
  panel.setup(settings, profile, online)
}
async function handle(action: string) {
  switch (action) {
    case 'language':
      language(!ar)
      paint(state, true)
      panel.menu(state, profile)
      break
    case 'menu':
      panel.menu(state, profile)
      break
    case 'profile':
      panel.profilePanel(profile)
      break
    case 'save':
      saveProfile()
      panel.menu(state, profile)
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
      updateHeader(state)
      if (dialog.open) panel.menu(state, profile)
      break
    case 'new':
      settings = { ...state.view.options }
      showSetup(false)
      break
    case 'invite':
      if (state.code && state.view.phase !== 'end') panel.share(state)
      else {
        settings = { ...state.view.options }
        showSetup(true)
      }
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
      const code = ($('code') as HTMLInputElement).value.toUpperCase().trim()
      if (/^[A-Z2-9]{12}$/.test(code)) await online(code)
      else {
        const input = $('code') as HTMLInputElement
        input.setCustomValidity(t('Enter a 12-character code.', 'اكتب الرمز من ١٢ خانة.'))
        input.reportValidity()
        input.oninput = () => input.setCustomValidity('')
      }
      break
    }
    case 'copy':
      try {
        await navigator.clipboard.writeText(panel.urlFor(state.code!))
        const button = dialog.querySelector('[data-do=copy]')!
        button.textContent = t('Link copied!', 'تم نسخ الرابط!')
      } catch {
        const input = $('link') as HTMLInputElement
        input.select()
        document.execCommand('copy')
      }
      break
    case 'share':
      await navigator.share({ title: 'Kout · كوت', url: panel.urlFor(state.code!) }).catch(() => {})
      break
    case 'scores':
      panel.scores(state)
      break
    case 'audit':
      download(state)
      break
    case 'react':
      panel.reactions()
      break
    case 'rules':
      panel.rules(state)
      break
    case 'solo':
      saveProfile()
      openSolo(false)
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
  if (dialog.dataset.id === 'waiting') e.preventDefault()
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
  if (target === dialog && dialog.dataset.id !== 'waiting') {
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
  if (d.card) {
    if (button.classList.contains('playable')) {
      audio.play('slide')
      await act({ type: 'play', card: d.card })
    } else if (button.classList.contains('illegal')) {
      audio.play('error')
      toast(
        state.view.trick.length
          ? t('Follow the lead suit', 'العب من نفس النوع')
          : t('You can’t lead that joker yet', 'ما تقدر تبدأ بهالجوكر الحين'),
      )
    } else if (!locked()) {
      button.classList.toggle('lifted')
      audio.play('slide')
    }
    return
  }
  audio.play('ui')
  if (d.bid) await act({ type: 'bid', bid: +d.bid })
  if (d.trump) await act({ type: 'trump', suit: d.trump as Suit })
  if (d.do) await handle(d.do)
  if (d.players) {
    settings = { ...settings, players: d.players === '6' ? 6 : 4, old: d.players === '0' }
    showSetup(dialog.dataset.id === 'invite')
  }
  if (d.avatar) {
    profile.avatar = Number(d.avatar)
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
if (initialCode) void online(initialCode)
else openSolo(hasSave())
