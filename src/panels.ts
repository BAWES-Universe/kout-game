import {
  $,
  ar,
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
import { audio } from './audio'
import { verified } from './audit'
import { winner, type Options } from './game/rules'
import { cardURL } from './cards'
import type { Profile, Snapshot } from './session'

export const dialog = $('dialog') as HTMLDialogElement
export const urlFor = (code: string) => new URL('?room=' + encodeURIComponent(code), location.href).href
export function display(id: string, title: string, content: string, cancel = true) {
  const panel = dialog.querySelector('.content')
  const top = dialog.open && dialog.dataset.id === id ? panel?.scrollTop : 0
  dialog.dataset.id = id
  dialog.innerHTML = `<div class="dialog-head"><h2>${title}</h2>${cancel ? tool('close', 'X', t('Close', 'إغلاق')) : ''}</div>
    <div class="content">${content}</div>`
  if (!dialog.open) dialog.showModal()
  dialog.querySelector('.content')!.scrollTop = top || 0
}
function line(action: string, shape: Icon, label: string, extra = '') {
  return `<button class="line" data-do="${action}">${icon(shape)}${label}${extra || icon('ChevronRight')}</button>`
}
const toggle = (yes: boolean) =>
  `<span class="toggle ${yes ? 'on' : ''}" role="switch" aria-checked="${yes}"></span>`
function profileEditor(profile: Profile) {
  return `<div class="profiles">${Array.from({ length: 8 }, (_, i) => `<button data-avatar="${i}" class="${i === profile.avatar ? 'selected' : ''}" aria-label="${t('Portrait ', 'الصورة ')}${i + 1}" aria-pressed="${i === profile.avatar}">${portrait(i)}</button>`).join('')}</div>
  <input type="text" id="name" maxlength="20" value="${esc(profile.name)}" aria-label="${t('Display name', 'اسم اللعب')}" placeholder="${t('Display name', 'اسم اللعب')}" autocomplete="nickname">`
}
export function menu(s: Snapshot, profile: Profile) {
  const o = s.view.options
  display(
    'menu',
    t('Table menu', 'قائمة الطاولة'),
    `
    <div class="summary">${portrait(profile.avatar)}<div><strong><bdi>${esc(profile.name)}</bdi></strong><p>${mode(o)} · ${s.code ? t('Private', 'خاص') : t('Solo', 'فردي')}</p></div>
    <button class="edit" data-do="profile">${icon('Pencil')} ${t('Profile', 'ملفك')}</button></div>
    ${line('new', 'Dices', t('New game', 'لعبة جديدة'))}
    ${line('invite', 'UserRoundPlus', t('Play with friends', 'العب مع ربعك'))}
    ${line('scores', 'History', t('Scores & history', 'النشرة والسجل'))}
    ${line('rules', 'BookOpen', t('How to play', 'طريقة اللعب'))}
    ${line('language', 'Globe', t('Language', 'اللغة'), `<b>${t('العربية', 'English')}</b>`)}
    ${line('sound', 'Volume2', t('Sound', 'الصوت'), toggle(audio.enabled))}
    ${line('voice', 'Mic', t('Kuwaiti voices', 'أصوات كويتية'), toggle(audio.voice))}
    ${line('music', 'Music', t('Music', 'الموسيقى'), toggle(audio.music))}
    ${line('motion', 'WandSparkles', t('Reduce motion', 'تقليل الحركة'), toggle(document.body.classList.contains('quiet')))}
    <div class="signature">KOUT &nbsp; ◆ &nbsp; BAWES UNIVERSE</div>`,
  )
}
export function profilePanel(profile: Profile) {
  display(
    'profile',
    t('Your profile', 'ملفك'),
    `${profileEditor(profile)}
  <p>${t('Your name and portrait apply when you take a seat.', 'اسمك وصورتك يظهرون لما تقعد على الطاولة.')}</p>
  <button class="gold" data-do="save">${t('Save', 'حفظ')}</button>`,
  )
}
export function scores(s: Snapshot) {
  const v = s.view
  const us = v.seat % 2
  const stats = (ours: boolean) => {
    const side = ours ? us : 1 - us
    return `<section class="${ours ? 'us' : 'them'}"><h3><i class="gem"></i>${team(ours)}<b>${v.scores[side]}</b></h3>
      <p>${s.players
        .map((p, i) => (i % 2 === side ? `<bdi>${seatName(s, i)}</bdi>` : ''))
        .filter(Boolean)
        .join(' · ')}</p>
      <strong>${t('Tricks', 'اللمات')} &nbsp; ${v.won[side]}</strong></section>`
  }
  const history = [...v.history]
    .reverse()
    .map(
      (r) => `<tr><td>${r.round}</td>
    <td>${r.maker === -1 ? '–' : seatName(s, r.maker)}</td><td>${r.bid || '–'} ${r.trump ? pip(r.trump) : ''}</td>
    <td>${r.team < 0 ? '–' : team(r.team === us) + ' +' + r.points}</td>
    <td>${r.scores[us]} – ${r.scores[1 - us]}</td></tr>`,
    )
    .join('')
  const deal = v.tricks
    .map((trick, i) => {
      const best = winner(trick, v.trump!)
      return `<li><b>${i + 1}</b><div>${trick.map((p) => `<img src="${cardURL(p.card)}" alt="${p.card}" title="${seatName(s, p.seat)}" class="${p.seat === best ? 'took' : ''}">`).join('')}</div><bdi>${seatName(s, best)}</bdi></li>`
    })
    .reverse()
    .join('')
  display(
    'scores',
    t('Scoreboard', 'النشرة'),
    `
    <div class="totals">${stats(true)}${stats(false)}</div>
    <h3>${t('Round ', 'توزيعة ')}${v.round} · ${t('Target ', 'النهاية ')}${v.options.target}</h3>
    <p>${v.maker < 0 ? t('No bid yet', 'ماكو طلب للحين') : `${seatName(s, v.maker)} · ${v.bid} ${v.trump ? pip(v.trump) : ''} ${v.malzoom ? t('Malzoom', 'ملزوم') : ''}`}</p>
    ${deal ? `<details><summary>${t('Tricks this round', 'لمّات التوزيعة')}</summary><ol>${deal}</ol></details>` : ''}
    <details open><summary>${t('Round history', 'سجل التوزيعات')}</summary>
    ${history ? `<table><thead><tr><th>#</th><th>${t('Maker', 'الطالب')}</th><th>${t('Bid', 'الطلب')}</th><th>${t('Points', 'النقاط')}</th><th>${t('Score', 'النتيجة')}</th></tr></thead><tbody>${history}</tbody></table>` : `<p>${t('The first result appears after this round.', 'تطلع أول نتيجة عقب هالتوزيعة.')}</p>`}
    </details>
    <details><summary>${icon('ShieldCheck')} ${t('Verify the deal', 'تحقق من التوزيع')}</summary>
    <p>${s.code ? t('The server committed to this shuffle before play. Verify every deal when the game ends.', 'ثبّت السيرفر الخلط قبل اللعب. تقدر تتحقق من كل توزيعة عقب نهاية اللعبة.') : t('Solo deals run on this device. You can replay the shuffle and moves after the match.', 'التوزيع الفردي على جهازك. تقدر تراجع الخلط واللعب بعد المباراة.')}</p>
    <code dir="ltr">${v.commitment}</code>
    ${v.reveal ? `<p>${verified(s) ? t('All deals and moves verified.', 'تم التحقق من التوزيعات واللعب.') : t('Unable to verify the original deal.', 'تعذّر التحقق.')}</p><button class="outline" data-do="audit">${t('Download replay', 'تنزيل سجل اللعب')}</button>` : ''}
    </details>`,
  )
}

function settings(o: Options) {
  const row = (key: keyof Options, label: string, values: [string | number | boolean, string][]) =>
    `<label>${label}<select data-key="${key}">${values.map(([value, text]) => `<option value="${value}" ${o[key] === value ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`
  const binary: [boolean, string][] = [
    [true, t('On', 'نعم')],
    [false, t('Off', 'لا')],
  ]
  return `<div class="seg">
    ${[4, 6, 0].map((n) => `<button data-players="${n}" class="${(o.old ? 0 : o.players) === n ? 'selected' : ''}">${mode({ ...o, players: n === 6 ? 6 : 4, old: n === 0 })}</button>`).join('')}
    </div>
    ${row('difficulty', t('Bot skill', 'مستوى الكمبيوتر'), [
      ['easy', t('Easy', 'سهل')],
      ['normal', t('Standard', 'عادي')],
      ['hard', t('Expert', 'محترف')],
    ])}
    ${row(
      'target',
      t('Target', 'النهاية'),
      [31, 51, 71, 101].map((n) => [n, String(n)]),
    )}
    ${row(
      'timer',
      t('Turn timer', 'وقت الدور'),
      [0, 15, 30, 45, 60].map((n) => [n, n ? n + t(' seconds', ' ثانية') : t('Off', 'بدون')]),
    )}
    <details><summary>${t('House rules', 'قوانين الديوانية')}</summary>
    ${row('forceDealer', t('Force dealer after passes', 'الموزّع ملزوم'), binary)}
    ${
      !o.old && o.forceDealer
        ? row('malzoom', t('Failed malzoom', 'خسارة الملزوم'), [
            [5, '5'],
            [10, '10'],
          ])
        : ''
    }
    ${
      o.old
        ? ''
        : row('bawan', t('Bawan wins instantly', 'فوز الباون'), [
            ['first', t('First deal', 'أول توزيعة')],
            ['always', t('Any deal', 'أي توزيعة')],
            ['never', t('Never', 'أبدًا')],
          ])
    }
    ${row('kout', t('Kout at 51–0', 'كوت ٥١–٠'), binary)}
    ${
      o.old
        ? ''
        : row('jokerLead', t('Lead a joker', 'البداية بالجوكر'), [
            ['standard', t('Honours or 8/9', 'الكبار أو ٨/٩')],
            ['bid', t('8 or 9 only', '٨ أو ٩ بس')],
            ['all', t('All trumps out', 'كل الحكم نزل')],
            ['ace', t('Ace rule', 'قاعدة الإكة')],
          ])
    }
    </details>`
}
export function setup(o: Options, profile: Profile, online: boolean) {
  const open = dialog.querySelector<HTMLElement>('details[open]') !== null && dialog.open
  display(
    online ? 'invite' : 'new',
    online ? t('Play with friends', 'العب مع ربعك') : t('New game', 'لعبة جديدة'),
    `
    ${online ? `<p>${t('Start a private table and share the link. Friends take a bot’s seat as they arrive.', 'افتح طاولة خاصة ودز الرابط لربعك. كل واحد يدخل ياخذ مكان الكمبيوتر.')}</p>${profileEditor(profile)}` : ''}
    ${settings(o)}
    <div class="cta">
    ${!online ? `<button class="gold" data-do="solo">${icon('Spade')}${t('Play solo', 'العب فردي')}</button>` : ''}
    <button class="${online ? 'gold' : 'outline'}" data-do="${online ? 'create' : 'friends'}">${icon('Users')}${t('Create private table', 'افتح طاولة خاصة')}</button>
    <button class="quiet-button" data-do="join">${t('Join with code', 'ادخل برمز')}</button>
    </div>`,
  )
  if (open) dialog.querySelector('details')!.open = true
}
export function share(s: Snapshot) {
  const code = s.code!
  const count = s.players.filter((p) => !p.bot).length
  display(
    'share',
    t('Invite friends', 'اعزم ربعك'),
    `
    <p>${t('Share this link so your friends can take a seat.', 'دز هالرابط لربعك عشان يدخلون الطاولة.')}</p>
    <h3 dir="ltr" class="room-code">${code}</h3>
    <input dir="ltr" aria-label="${t('Table link', 'رابط الطاولة')}" readonly value="${esc(urlFor(code))}" id="link">
    <button class="gold" data-do="copy">${icon('Copy')}${t('Copy link', 'نسخ الرابط')}</button>
    ${typeof navigator.share === 'function' ? `<button class="outline" data-do="share">${icon('Share2')}${t('Share', 'مشاركة')}</button>` : ''}
    <p>${count} / ${s.players.length} ${t('seats taken', 'مقاعد محجوزة')}</p>`,
  )
}
export function join(profile: Profile, code = '') {
  display(
    'join',
    t('Join a table', 'ادخل الطاولة'),
    `${profileEditor(profile)}
  <p>${t('Table code', 'رمز الطاولة')}</p>
  <input dir="ltr" autocomplete="off" id="code" placeholder="XXXXXXXXXXXX" maxlength="12" value="${esc(code)}">
  <button class="gold" data-do="enter">${t('Take a seat', 'ادخل')}</button>`,
  )
}
export function waiting() {
  display('waiting', t('Joining table…', 'قاعدين ندخل…'), '<div class="spinner"></div>', false)
}
export function rules(s: Snapshot) {
  display(
    'rules',
    t('How to play', 'طريقة اللعب'),
    guide(s.view.options, ar) +
      `<p class="credit">${t('Kuwaiti voices and card foley generated with', 'الأصوات الكويتية ومؤثرات الورق مولّدة باستخدام')} <a href="https://elevenlabs.io" rel="noreferrer" target="_blank">ElevenLabs</a></p>`,
  )
}
export function reactions() {
  display(
    'react',
    t('Quick reactions', 'تفاعلات'),
    `<div class="reactions">${messages.map((_, i) => `<button data-react="${i}">${phrase(i)}</button>`).join('')}</div>`,
  )
}
