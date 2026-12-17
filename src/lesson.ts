import { chooseAction } from './game/bots'
import { isJoker, lead, playOf, suit, winner, type Action, type View } from './game/rules'
import { icon, pip, t } from './design'

// Hints only see what the seated player sees. The suggestion is advisory,
// while the existing buttons and the rules engine still own every input.
export function hint(v: View): Action | undefined {
  if (!v.legal.length || !['bid', 'play', 'trump'].includes(v.phase)) return
  return chooseAction(v, 'normal')
}

function tip(v: View, next?: Action) {
  if (!next) {
    if (v.phase === 'bid') return t('Look for the mint ◆ on your team.', 'ربعك علامتهم ◆ بالفيروزي')
    if (v.phase === 'trump') return t('Highest call picks the strongest suit.', 'أعلى طلب يختار الحكم')
    if (v.phase === 'play' && !v.tricks.length) {
      const target = v.maker % 2 === v.seat % 2 ? v.bid : (v.options.old ? 9 : 10) - v.bid
      if (target === 1) return t('One trick wins the deal for us!', 'لمّة وحدة وتكون التوزيعة لنا!')
      return t(`Win ${target} tricks together to score.`, `تاخذون ${target} لمّات وتصير النقاط لكم`)
    }
    return ''
  }
  if (next.type === 'bid') {
    if (v.malzoom)
      return t('Everyone passed. You’re up for at least five tricks.', 'كلهم طافوا، إنت ملزوم بباب أو أكثر')
    if (v.legal.length === 1) return t('That’s the highest call. Tap Pass.', 'ماكو أعلى من هالطلب. قول طاف')
    if (v.maker >= 0 && v.maker % 2 === v.seat % 2 && !next.bid)
      return t('Your partner called. Pass and help them win.', 'رفيجك طلب، قول طاف وساعده')
    return next.bid
      ? t(`How many tricks can your team win? Try ${next.bid}.`, `جم لمّة تقدرون تاخذون؟ جرّب ${next.bid}`)
      : t('How many tricks can you take together? Try Pass.', 'إنت وربعك جم لمّة تاخذون؟ طوّفها هالمرّة')
  }
  if (next.type === 'trump') {
    return t(
      `Pick a suit to beat the others. Try ${pip(next.suit)}`,
      `الحكم يقصّ الباجي. شرايك بـ ${pip(next.suit)}؟`,
    )
  }
  if (next.type !== 'play') return ''
  const trump = v.trump!
  const led = lead(v.trick, trump)
  const partner = winner(v.trick, trump) % 2 === v.seat % 2
  const candidate = playOf(v, next.card)
  const wins = winner([...v.trick, candidate], trump) === v.seat
  if (candidate.dead) return t('This joker won’t count. Play it to finish.', 'هالجوكر طايح، نزّله ونخلّص')
  if (!led && !v.tricks.length)
    return t('Lead a card. Everyone else plays one too.', 'انزل بورقة، وكل واحد ينزل وراك')
  if (!led && v.trick.length)
    return t('The joker is out. You pick the suit now.', 'الجوكر طايح. الدور عليك تفتح')
  if (next.card === 'JR') return t('The red joker beats every other card.', 'الجيكر ياكل كل الورق')
  if (next.card === 'JB')
    return t('Only the red joker or trump ace can beat this.', 'بس الجيكر وإكّة الحكم ياكلون الميكر')
  if (!led) return t('You took the last trick. You lead this one.', 'اللمّة لك، إنت تفتح الحين')
  if (!v.tricks.length && suit(next.card) === led)
    return t(
      `Play ${pip(led)} too. Highest wins unless it’s trumped.`,
      `عندك ${pip(led)}؟ انزل منه. الأكبر ياكل إلا إذا قصّوا`,
    )
  if (partner && !wins)
    return t('Your partner is ahead. Save your high cards.', 'رفيجك ماكلها. خلّ القوي حق بعدين')
  if (led !== trump && suit(next.card) === trump && wins)
    return t(
      `No ${pip(led)}? Cut in with trump ${pip(trump)}`,
      `ما عندك ${pip(led)}؟ قصّ بالحكم ${pip(trump)}`,
    )
  if (!v.hand.some((c) => suit(c) === led || (isJoker(c) && led === trump)))
    return t(`Out of ${pip(led)}? Any card goes.`, `ما عندك ${pip(led)}؟ نزّل اللي تبي`)
  if (v.hand.length === 1) return t('Last card. Let’s see who scores!', 'آخر ورقة، خل نشوف منو ياكلها!')
  if (wins) return t('This one beats the cards on the table.', 'تقدر تنزّل هذي وتاكلهم')
  return t('Play low and keep your stronger cards.', 'نزّل الصغير ووفّر القوي')
}
export function lesson(v: View, next?: Action) {
  const text = tip(v, next)
  if (!text) return ''
  const skip = t('Turn off tips', 'كمّل بدون تلميحات')
  return `<div class="lesson">${icon('WandSparkles')}<span>${text.replace('◆', '<strong class="us"><i class="gem"></i></strong>')}</span><button aria-label="${skip}" title="${skip}" data-do="skip-coach">${icon('X')}</button></div>`
}
