import { chooseAction } from './game/bots'
import { handTarget, isJoker, lead, playOf, suit, winner, type Action, type View } from './game/rules'
import { icon, t } from './design'
import { optionsBid, suitLabel } from './hud'

// Hints only see what the seated player sees. The suggestion is advisory,
// while the existing buttons and the rules engine still own every input.
export function hint(v: View): Action | undefined {
  if (!v.legal.length || !['bid', 'play', 'trump'].includes(v.phase)) return
  return chooseAction(v, 'normal')
}

function tip(v: View, next?: Action) {
  if (!next) {
    if (v.phase === 'bid') {
      const mint = `<strong class="us"><i class="gem"></i>${t('mint', 'الفيروزي')}</strong>`
      return t(`Your team wears ${mint}.`, `تعرف ربعك من اللون ${mint}`)
    }
    if (v.phase === 'trump') return t('Highest call picks Hokom.', 'أعلى طلب يختار الحكم')
    if (v.phase === 'play' && !v.tricks.length) {
      const target = handTarget(v, v.seat % 2)
      if (target === 1) return t('Take one and the deal is ours!', 'لمّة وحدة وتكون التوزيعة لنا!')
      return t(`Take ${target} together to score.`, `تاخذون ${target} لمّات وتصير النقاط لكم`)
    }
    return ''
  }
  if (next.type === 'bid') {
    if (v.malzoom) return t('Everyone said Taf. Bab or higher?', 'كلهم طافوا، إنت ملزوم بباب أو أكثر')
    if (v.legal.length === 1) return t('That’s the highest call. Say Taf.', 'ماكو أعلى من هالطلب. قول طاف')
    if (v.maker >= 0 && v.maker % 2 === v.seat % 2 && !next.bid)
      return t('Your partner called. Say Taf and help.', 'رفيجك طلب، قول طاف وساعده')
    return next.bid
      ? t(
          `How many can you take? Try ${optionsBid(v, next.bid)}.`,
          `جم لمّة تقدرون تاخذون؟ جرّب ${optionsBid(v, next.bid)}`,
        )
      : t('Say Taf to pass this time.', 'ورقك مو قوي؟ قول طاف')
  }
  if (next.type === 'trump') {
    return t(
      `Hokom beats other suits. Try ${suitLabel(next.suit)}`,
      `الحكم يقصّ الباجي. شرايك في ${suitLabel(next.suit)}؟`,
    )
  }
  if (next.type !== 'play') return ''
  const trump = v.trump!
  const led = lead(v.trick, trump)
  const partner = winner(v.trick, trump) % 2 === v.seat % 2
  const candidate = playOf(v, next.card)
  const wins = winner([...v.trick, candidate], trump) === v.seat
  if (candidate.dead) return t('This joker will die. It can’t win.', 'هالجوكر بيخيس، ما ياكل اللمّة')
  if (!led && !v.tricks.length)
    return t('Lead a card. Everyone else plays one too.', 'انزل بورقة، وكل واحد ينزل وراك')
  if (!led && v.trick.length) return t('Dead joker. You set the suit.', 'خاس الجوكر! إنت تفتح الحين')
  if (
    led === trump &&
    !v.hand.some((c) => suit(c) === trump) &&
    v.hand.some(isJoker) &&
    v.hand.some((c) => !isJoker(c))
  ) {
    return partner
      ? t('Your partner’s ahead. Save your joker and play low.', 'رفيجك ماكلها، قطّ الصغير وخلّ جوكرك')
      : t('Out of the Hokom suit? Your joker is optional.', 'ما عندك من نوع الحكم؟ مو لازم تنزّل جوكرك')
  }
  if (next.card === 'JR') return t('The red joker beats every other card.', 'الجيكر ياكل كل الورق')
  if (next.card === 'JB')
    return t('Only the red joker and Hokom ace beat this.', 'بس الجيكر وإكّة الحكم ياكلون الميكر')
  if (!led) return t('You took it. You lead now.', 'اللمّة لك، إنت تفتح الحين')
  if (!v.tricks.length && suit(next.card) === led)
    return t(
      `Match ${suitLabel(led)}. High card wins unless cut.`,
      `عندك ${suitLabel(led)}؟ انزل منه. الأكبر ياكل إلا إذا قصّوا`,
    )
  if (partner && !wins) return t('Your partner’s ahead. Play low.', 'رفيجك ماكلها. خلّ القوي حق بعدين')
  if (led !== trump && suit(next.card) === trump && wins)
    return t(
      `No ${suitLabel(led)}? Cut with ${suitLabel(trump)}`,
      `ما عندك ${suitLabel(led)}؟ قصّ بالحكم ${suitLabel(trump)}`,
    )
  if (!v.hand.some((c) => suit(c) === led))
    return t(`Out of ${suitLabel(led)}? Any card goes.`, `ما عندك ${suitLabel(led)}؟ نزّل اللي تبي`)
  if (v.hand.length === 1) return t('Last card. Let’s see who scores!', 'آخر ورقة، خل نشوف منو ياكلها!')
  if (wins) return t('This one beats the cards on the table.', 'تقدر تنزّل هذي وتاكلهم')
  return t('Play low and keep your stronger cards.', 'نزّل الصغير ووفّر القوي')
}
export function lesson(v: View, next?: Action) {
  const text = tip(v, next)
  if (!text) return ''
  const skip = t('Turn off tips', 'كمّل بدون تلميحات')
  return `<div class="lesson">${icon('WandSparkles')}<span>${text}</span><button aria-label="${skip}" title="${skip}" data-do="skip-coach">${icon('X')}</button></div>`
}
