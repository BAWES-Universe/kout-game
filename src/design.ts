import {
  createElement,
  BookOpen,
  House,
  Sparkles,
  ChevronsUp,
  Medal,
  SlidersHorizontal,
  Play,
  ArrowLeft,
  RotateCcw,
  KeyRound,
  ChartNoAxesColumn,
  ChevronDown,
  CircleHelp,
  Clock3,
  Copy,
  Crown,
  Dices,
  Globe,
  Handshake,
  History,
  Menu,
  MessageCircleMore,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  Smile,
  Trophy,
  UserRoundPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  ChevronRight,
  Music,
  Mic,
  WifiOff,
  ArrowRight,
  Check,
  Spade,
  Pencil,
  WandSparkles,
} from 'lucide'
import type { Options, Suit } from './game/rules'
import { botNames } from './game/bots'
import { suitPath } from './cards'
import type { Snapshot } from './session'

export const $ = (id: string) => document.getElementById(id)!
export const storage = {
  get(key: string) {
    try {
      return localStorage.getItem('kout:' + key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem('kout:' + key, value)
    } catch {
      /* Session only. */
    }
  },
}
// Diwaniya persisted the browser locale even when no one chose a language.
// Remember only explicit choices made with the Arabic-first interface.
const languageKey = 'ui-language'
export let ar = true
export function language(isArabic: boolean) {
  ar = isArabic
  document.documentElement.lang = ar ? 'ar' : 'en'
  document.documentElement.dir = ar ? 'rtl' : 'ltr'
  storage.set(languageKey, ar ? 'ar' : 'en')
}
if (storage.get(languageKey) === 'en') language(false)
export const t = (en: string, arabic: string) => (ar ? arabic : en)
export const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const shapes = {
  BookOpen,
  House,
  Sparkles,
  ChevronsUp,
  Medal,
  SlidersHorizontal,
  Play,
  ArrowLeft,
  RotateCcw,
  KeyRound,
  ChartNoAxesColumn,
  ChevronDown,
  CircleHelp,
  Clock3,
  Copy,
  Crown,
  Dices,
  Globe,
  Handshake,
  History,
  Menu,
  MessageCircleMore,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  Smile,
  Trophy,
  UserRoundPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  ChevronRight,
  Music,
  Mic,
  WifiOff,
  ArrowRight,
  Check,
  Spade,
  Pencil,
  WandSparkles,
}
export type Icon = keyof typeof shapes
const icons = new Map<Icon, string>()
export function icon(id: Icon) {
  if (!icons.has(id))
    icons.set(id, createElement(shapes[id], { 'aria-hidden': 'true', 'stroke-width': 1.8 }).outerHTML)
  return icons.get(id)!
}
export function tool(action: string, symbol: Icon, label: string) {
  return `<button class="icon" data-do="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
}
export function pip(s: Suit) {
  return `<svg class="suit ${s}" viewBox="-22 -22 44 44" aria-label="${suitName(s)}"><path fill="currentColor" d="${suitPath[s]}"/></svg>`
}
export function suitName(s: Suit) {
  return { S: t('Spades', 'سبيت'), H: t('Hearts', 'حاس'), D: t('Diamonds', 'ديمن'), C: t('Clubs', 'كلفس') }[s]
}
export function deadCall(card: string) {
  return card === 'JR' ? t('Red joker is dead!', 'خاس الجيكر!') : t('Black joker is dead!', 'خاس الميكر!')
}
export function cardName(c: string) {
  if (c === 'JR') return t('Red joker', 'الجيكر')
  if (c === 'JB') return t('Black joker', 'الميكر')
  return c.slice(0, -1) + ' ' + suitName(c.slice(-1) as Suit)
}
export const mode = (o: Options) =>
  o.old ? t('Old Kout', 'كوت قديم') : t('Bo ' + o.players, o.players === 4 ? 'بو أربعة' : 'بو ستة')
export const bidName = (bid: number) =>
  bid === 5 ? t('Bab', 'باب') : bid === 9 ? t('Bawan', 'باون') : bid === 0 ? t('Taf', 'طاف') : String(bid)
export const team = (ours: boolean) => (ours ? t('Us', 'لنا') : t('Them', 'لهم'))
export function characterName(avatar: number) {
  const [en, kw] = botNames[avatar]
  return t(en, kw)
}
// Keep each voice short enough to fit a speech bubble on a six-seat table.
const cheers = [
  ['What a play!', 'يا لعبك!'],
  ['Bring it on!', 'هاتوهم!'],
  ['Called it!', 'قلت لكم!'],
  ['That’s Kout!', 'هذا الكوت!'],
  ['Beautiful!', 'يا سلام!'],
  ['Let’s go!', 'ولّعها!'],
  ['Proud of you!', 'عشتوا!'],
  ['Coffee’s on me!', 'قهوتكم عليّ!'],
]
export function characterLine(avatar: number) {
  const [en, kw] = cheers[avatar]
  return t(en, kw)
}
// A stable pick survives a language switch. Keep suggested names distinct
// from the regulars so nobody gets two players called Bader at a solo table.
const guests = {
  men: [
    ['Mishari', 'مشاري'],
    ['Nasser', 'ناصر'],
    ['Yousef', 'يوسف'],
    ['Bashar', 'بشار'],
    ['Mubarak', 'مبارك'],
    ['Othman', 'عثمان'],
    ['Hamad', 'حمد'],
    ['Abdulaziz', 'عبدالعزيز'],
    ['Fawaz', 'فواز'],
    ['Barrak', 'برّاك'],
    ['Hamadah', 'حمادة'],
    ['Saud', 'سعود'],
    ['Faisal', 'فيصل'],
    ['Talal', 'طلال'],
    ['Ali', 'علي'],
    ['Abdullah', 'عبدالله'],
  ],
  women: [
    ['Dalal', 'دلال'],
    ['Hessa', 'حصّة'],
    ['Sheikha', 'شيخة'],
    ['Lulwa', 'لولوة'],
    ['Bibi', 'بيبي'],
    ['Anoud', 'العنود'],
    ['Reem', 'ريم'],
    ['Munira', 'منيرة'],
    ['Fatma', 'فاطمة'],
    ['Sara', 'سارة'],
    ['Haya', 'هيا'],
    ['Latifa', 'لطيفة'],
    ['Mariam', 'مريم'],
    ['Maha', 'مها'],
    ['Nouf', 'نوف'],
    ['Ghalia', 'غالية'],
  ],
}
export function guestName(avatar: number, seed: number) {
  const pool = [2, 4, 6].includes(avatar) ? guests.women : guests.men
  const [en, kw] = pool[(seed >>> 0) % pool.length]
  return t(en, kw)
}
export function seatName(s: Snapshot, seat: number) {
  if (seat === s.view.seat) return t('You', 'أنت')
  const p = s.players[seat]
  return p.bot ? characterName(p.avatar) : esc(p.name)
}
export function portrait(index: number) {
  return `<span class="portrait" style="background-position: ${((index % 4) * 100) / 3}% ${index > 3 ? 100 : 0}%"></span>`
}
export const messages = [
  ['👏', 'Nice one!', 'كفو!'],
  ['😄', 'Haha', 'ههههه'],
  ['🔥', 'On fire!', 'نار!'],
  ['☕', 'Coffee?', 'قهوة؟'],
  ['👀', 'I see you', 'أشوفك'],
  ['💔', 'Ouch!', 'آخ!'],
  ['🤝', 'Well played', 'يعطيك العافية'],
  ['🥳', 'Let’s go!', 'يلا!'],
]
export function phrase(i: number) {
  const [emoji, en, arabic] = messages[i]
  return `<span>${emoji}</span> ${t(en, arabic)}`
}
export const brand = `<span class="logo" dir="ltr"><b lang="ar" dir="rtl">كوت</b><span>Kout</span></span>`
export function reduced() {
  return document.body.classList.contains('quiet') || matchMedia('(prefers-reduced-motion: reduce)').matches
}
let pop: number
export function toast(message: string) {
  clearTimeout(pop)
  $('toast').textContent = message
  $('toast').classList.add('shown')
  pop = window.setTimeout(() => $('toast').classList.remove('shown'), 3200)
}
