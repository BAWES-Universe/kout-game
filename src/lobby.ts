import { $, ar, characterName, esc, icon, portrait, storage, t, tool, type Icon } from './design'
import { audio } from './audio'
import { display } from './panels'
import { hasSave } from './solo'
import type { Profile } from './session'
import type { Career } from './game/progress'
import { badge, rankTitle, dailyPearls } from './career'
import './lobby.css'

// Hand-painted brass and enamel buttons share the playing cards’ suit geometry.
const fan = `<svg class="fan-mark" aria-hidden="true" viewBox="0 0 64 52" fill="#ffe9b7" stroke="#542d13" stroke-width="2.3">
 <g transform="rotate(-24 27 44)"><rect x="12" y="9" width="26" height="36" rx="3.5"/><path d="M17 14l3 5-3 5-3-5Z" fill="#a32b25" stroke="none"/></g>
 <rect x="18" y="4" width="27" height="39" rx="3.5"/>
 <g transform="rotate(20 33 39)"><rect x="26" y="4" width="27" height="39" rx="3.5" fill="#fff7d9"/>
 <path fill="#31221c" stroke="none" d="M39 12c-4 6-9 7-9 12 0 4 5 6 8 2l-2 6h7l-3-6c4 4 9 2 9-2 0-4-6-7-10-12Z"/></g></svg>`
const dust = Array.from(
  { length: 26 },
  (_, i) =>
    `<i style="left:${(i * 31) % 98}%;top:${(i * 41) % 94}%;animation-delay:-${i * 1.7}s;animation-duration:${8 + (i % 8)}s"></i>`,
).join('')
const action = (doAction: string, glyph: Icon, label: string) =>
  `<button data-do="${doAction}">${icon(glyph)}<span>${label}</span></button>`
const title = () => `<h1 aria-label="${t('Kout', 'كوت')}"><span></span></h1>`

export function updateVisitor(profile: Profile, ready: boolean, stats?: Career | null) {
  const person = $('visitor')
  if (!person) return
  const level = stats?.player.level
  const rank = level ? `${rankTitle(level)} · ${level}` : t('My profile', 'ملفّي')
  person.innerHTML = `<span class="gilt-face">${portrait(profile.avatar)}${level ? badge(level) : ''}</span>
 <span><bdi>${ready ? esc(profile.name) : t('Set name', 'اختار اسمك')}</bdi>
 ${ready ? `<small>${rank}</small>` : ''}</span>`
  const ranked = document.querySelector('#lobby [data-do=ranked] > span')
  if (ranked && stats) {
    const label = stats.active ? t('Resume', 'كمّل التحدّي') : t('Challenge', 'تحدّي اليوم')
    ranked.innerHTML = `${label}${dailyPearls(stats.remaining)}`
  }
  person.dataset.do = ready ? 'career' : 'identity'
}

export function lobby(
  profile: Profile,
  ready: boolean,
  count: number,
  recent: boolean,
  stats?: Career | null,
) {
  const resume = recent || hasSave()
  const el = $('lobby')
  el.innerHTML = `<div class="terrace" aria-hidden="true"><div class="evening"></div><div class="embers">${dust}</div></div>
 <div class="lobby-bar">
   <button id="visitor"></button>
   <div class="utilities">
    <button data-do="language" lang="${ar ? 'en' : 'ar'}">${t('العربية', 'English')}</button>
    ${tool('sound', audio.enabled ? 'Volume2' : 'VolumeX', audio.enabled ? t('Mute', 'سكّر الصوت') : t('Sound on', 'شغّل الصوت'))}
    ${tool('menu', 'Settings', t('Settings', 'الإعدادات'))}
   </div>
 </div>
 <div class="lobby-deck">
  ${title()}
  <div class="entrance">
   <div class="formats">
    <div role="group" aria-label="${t('Game size', 'عدد اللاعبين')}">${[4, 6].map((n) => `<button data-mode="${n}" aria-pressed="${n === count}">${n === 4 ? t('Bo 4', 'بو أربعة') : t('Bo 6', 'بو ستة')}</button>`).join('')}</div>
    ${tool('new', 'SlidersHorizontal', t('Game options & Old Kout', 'خيارات اللعب والكوت القديم'))}
   </div>
   <button data-do="quick" class="play-now">${fan}${t('Play now', 'العب الحين')}${icon('ChevronRight')}</button>
   <div class="alternates">
     ${action('invite', 'Users', t('Friends', 'مع ربعك'))}
     ${action('ranked', 'Trophy', t('Challenge', 'تحدّي اليوم'))}
   </div>
   ${resume ? `<button class="return-visit" data-do="resume">${icon('RotateCcw')}${recent ? t('Back to your table', 'ردّ لطاولتك') : t('Continue your game', 'كمّل لعبتك')}</button>` : ''}
   <div class="compass">
    ${action('learn', 'BookOpen', t('Learn to play', 'علّمني'))}
    ${action('leaders', 'Medal', t('Leaders', 'الصدارة'))}
    ${action('join', 'KeyRound', t('Enter code', 'عندي رمز'))}
   </div>
  </div>
 </div>`
  updateVisitor(profile, ready, stats)
}
export function welcome(profile: Profile, intent: string, ready: boolean) {
  const invitation = intent === 'link'
  const firstGame = !ready && intent === 'quick'
  const portraits = Array.from(
    { length: 8 },
    (_, i) =>
      `<button data-avatar="${i}" aria-pressed="${profile.avatar === i}" aria-label="${characterName(i)}">${portrait(i)}${icon('Check')}</button>`,
  ).join('')
  const hasName = ready || !!storage.get('name')
  const prompt = invitation ? t('Your seat’s waiting', 'ربعك ناطرينك') : t('Welcome in', 'حيّاك الله')
  display(
    'welcome',
    prompt,
    `<div class="choose-face">
  <p>${t('Choose your portrait', 'اختار شخصيّتك')}</p>
  <div class="profiles">${portraits}</div>
  <label class="nickname"><span>${t('What should we call you?', 'شنو نناديك؟')}</span>
  <input type="text" id="name" dir="${ar ? 'rtl' : 'ltr'}" maxlength="20" value="${hasName ? esc(profile.name) : ''}" placeholder="${esc(profile.name)}" autocomplete="nickname" enterkeyhint="done"></label>
  ${firstGame ? `<label class="show-tips"><input id="with-tips" type="checkbox" checked>${t('Help me through my first deal', 'ورّني شلون ألعب أول توزيعة')}</label>` : ''}
  <button data-do="welcome" class="gold">${intent === 'identity' ? t('Save', 'حفظ') : invitation ? t('Join your friends', 'دش مع ربعك') : t('Let’s go', 'يلا نلعب')}${icon('ArrowRight')}</button>
  ${invitation ? `<button data-do="link-language" class="quiet-button">${t('العربية', 'English')}</button>` : ''}
 </div>`,
  )
}
