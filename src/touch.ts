import { audio } from './audio'
import { reduced } from './design'

/** A tap still works anywhere on the visible card. Lift and drag gives an
 * explicit release point, including the option to bring the card back. */
export function dragToPlay(hand: HTMLElement, play: (card: string) => void) {
  let held: HTMLButtonElement | null = null
  let x = 0,
    y = 0,
    dragging = false
  let blockClick = false
  let pointer = -1

  function release() {
    held?.classList.remove('dragging', 'ready')
    held?.style.removeProperty('translate')
    held = null
    dragging = false
    pointer = -1
  }

  hand.addEventListener('pointerdown', (e) => {
    const card = (e.target as Element).closest<HTMLButtonElement>('button.playable')
    if (!card || !e.isPrimary || e.button !== 0) return
    held = card
    pointer = e.pointerId
    x = e.clientX
    y = e.clientY
    blockClick = false
    card.setPointerCapture(pointer)
  })
  hand.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== pointer) return
    const up = y - e.clientY
    if (!dragging) {
      if (Math.abs(up) + Math.abs(x - e.clientX) < 10) return
      dragging = true
      held.classList.add('dragging')
      audio.play('slide')
    }
    if (!reduced()) held.style.translate = `${e.clientX - x}px ${Math.min(12, -up)}px`
    held.classList.toggle('ready', up > Math.min(60, innerHeight * 0.075))
  })
  hand.addEventListener('pointerup', (e) => {
    if (!held || e.pointerId !== pointer) return
    const card = held
    blockClick = dragging
    const commit = dragging && card.matches('.playable.ready')
    release()
    if (commit) play(card.dataset.card!)
  })
  // A gesture interrupted by a notification, tab switch or Safari navigation
  // must never drop a card when the player returns.
  window.addEventListener('pagehide', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release()
  })
  hand.addEventListener('pointercancel', (e) => {
    if (e.pointerId === pointer) release()
  })
  hand.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === pointer) release()
  })
  hand.addEventListener('click', (e) => {
    if (blockClick && e.detail) {
      e.stopPropagation()
      blockClick = false
    }
  })
}
