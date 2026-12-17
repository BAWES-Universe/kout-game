import { createElement, Download } from 'lucide'
import { esc, icon, t } from './design'
import type { Stats } from './game/progress'
import { rankTitle } from './medals'
import { printCard, type Print } from './sharePrint'
import './shareCard.css'

export function shareCard(p: Stats) {
  return showPrints([
    {
      type: 'profile',
      subject: { name: p.name, avatar: p.avatar },
      headline: p.name,
      label: rankTitle(p.level) + '   ·   ' + t('Level ', 'مستوى ') + p.level,
      level: p.level,
      wins: p.wins,
      points: p.points,
      badges: p.achievements.length,
    },
  ])
}

// The QR, the share sheet and the clipboard all use the same public game URL.
// Never include a private room, query parameters, or a fragment in a souvenir.
export async function showPrints(prints: Print[], start = 0) {
  if (document.getElementById('share-card')) return
  const url = location.protocol === 'file:' ? 'https://kout.bawes.net/' : location.origin + location.pathname
  const sheet = document.createElement('dialog')
  sheet.id = 'share-card'
  const title = prints[0].type === 'profile' ? t('My Kout card', 'بطاقتي بالكوت') : t('Share', 'شارك ربعك')
  sheet.setAttribute('aria-label', title)
  const choice = prints.length > 1
  const downloadIcon = createElement(Download, { 'aria-hidden': 'true', 'stroke-width': 1.8 }).outerHTML
  sheet.innerHTML = `
    <header class="dialog-head">
      ${
        choice
          ? `<div role="group" aria-label="${t('Card', 'البطاقة')}">
        <button data-moment>${t('Result', 'النتيجة')}</button>
        <button data-level>${t('Level up', 'الترقية')}</button>
      </div>`
          : `<span class="panel-stamp">${icon('Share2')}</span><h2>${title}</h2>`
      }
      <button class="icon" autofocus data-dismiss aria-label="${t('Close', 'سكّر')}">${icon('X')}</button>
    </header>
    <div class="print-preview">
      <div class="spinner" role="status"></div>
      <img data-preview hidden>
    </div>
    <footer>
      <button class="gold" data-send hidden>${icon('Share2')}${t('Share card', 'شارك البطاقة')}</button>
      <div class="print-actions">
        <button class="outline" data-download disabled>${downloadIcon}${t('Save image', 'احفظ الصورة')}</button>
        <button class="outline" data-copy>${icon('Copy')}${t('Copy link', 'انسخ الرابط')}</button>
      </div>
      <small role="status"></small>
      <input dir="ltr" hidden readonly value="${esc(url)}" aria-label="${t('Play link', 'رابط اللعب')}">
    </footer>`
  document.body.append(sheet)
  const button = (name: string) => sheet.querySelector<HTMLButtonElement>(`[data-${name}]`)!
  const image = sheet.querySelector('img')!
  const spinner = sheet.querySelector<HTMLElement>('.spinner')!
  const message = sheet.querySelector('small')!
  const link = sheet.querySelector('input')!
  const save = button('download')
  const share = button('send')
  const files: Promise<File>[] = []
  let staged: { file: File; src: string; shareData: ShareData } | undefined
  let revision = 0
  const discard = () => {
    if (staged) URL.revokeObjectURL(staged.src)
    staged = undefined
  }
  sheet.onclose = () => {
    discard()
    sheet.remove()
  }
  button('dismiss').onclick = () => sheet.close()
  sheet.onclick = (event) => {
    if (event.target !== sheet) return
    const { left, right, top, bottom } = sheet.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      sheet.close()
  }
  sheet.showModal()

  // Encode before the next tap so iOS still sees a user gesture when share()
  // is called. Rapid tab switches must never send the previous card.
  async function select(index: number) {
    const card = prints[index]
    if (card.type === sheet.dataset.type && staged) return
    const request = ++revision
    sheet.dataset.type = card.type
    if (choice) {
      button('moment').setAttribute('aria-pressed', String(index === 0))
      button('level').setAttribute('aria-pressed', String(index === 1))
    }
    discard()
    message.textContent = ''
    save.disabled = true
    share.hidden = link.hidden = image.hidden = true
    spinner.hidden = false
    try {
      const file = await (files[index] ??= printCard(card, url))
      if (request !== revision || !sheet.open) return
      const shareData: ShareData = { files: [file], title: card.headline + ' · ' + t('Kout', 'كوت'), url }
      staged = { file, src: URL.createObjectURL(file), shareData }
      image.src = staged.src
      const detail = card.type === 'moment' ? card.scores.join(' – ') : t('Level ', 'مستوى ') + card.level
      image.alt = [card.headline, card.label, detail].join(' · ')
      image.hidden = save.disabled = false
      // Some share targets accept a file or a URL separately. The image
      // always includes the play link as a QR, even on a file-only target.
      if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
        if (!navigator.canShare(shareData)) delete shareData.url
        share.hidden = !navigator.canShare(shareData)
      }
    } catch {
      if (request === revision) message.textContent = t('Couldn’t make the card', 'ما قدرنا نجهّز البطاقة')
    } finally {
      if (request === revision) spinner.hidden = true
    }
  }
  if (choice) {
    button('level').onclick = () => select(1)
    button('moment').onclick = () => select(0)
  }
  share.onclick = async () => {
    if (!staged) return
    try {
      await navigator.share(staged.shareData)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      message.textContent = t('Save the image or copy the link.', 'احفظ الصورة أو انسخ الرابط.')
    }
  }
  save.onclick = () => {
    if (!staged) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(staged.file)
    a.download = staged.file.name
    sheet.append(a)
    a.click()
    a.remove()
    // A download may still be in progress when the user closes the modal.
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  button('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url)
      message.textContent = t('Play link copied', 'نسخنا رابط اللعب')
    } catch {
      link.hidden = false
      link.focus()
      link.select()
    }
  }
  await select(start)
}
