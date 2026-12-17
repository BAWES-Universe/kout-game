import type { Options } from './game/rules'

/** Describe this table's live rules, including the scoring exceptions. */
export function guide(options: Options, ar: boolean): string {
  const { players, old, timer, target, forceDealer, malzoom, jokerLead, kout, bawan } = options
  const t = (en: string, kw: string) => ar ? kw : en
  const section = (title: string, lines: string[], open = false) =>
    `<details${open ? ' open' : ''}><summary>${title}</summary>${lines.filter(Boolean)
      .map(line => line.startsWith('<table>') ? line : `<p>${line}</p>`).join('')}</details>`
  const size = old ? 8 : 9
  const mode = old ? t('Old Kout', 'الكوت القديم') : players === 4
    ? t('Kout Bo 4', 'كوت بو أربعة') : t('Kout Bo 6', 'كوت بو ستة')
  const team = players === 4
    ? t('Your partner sits opposite you.', 'اللي جدامك شريكك.')
    : t('Your teammates sit two seats to either side of you.', 'بينك وبين كل واحد من ربعك لاعب من الفريق الثاني.')
  const intro = `<p><strong>${mode}</strong> · ${t(`First team to ${target} wins.`, `أول فريق يوصل ${target} يفوز.`)} ${team}</p>`

  const bidding = section(t('What should I bid?', 'شكثر أطلب؟'), [
    t(`You have ${size} cards. One card from each player makes a trick. Bid how many of the ${size} tricks your <strong>whole team</strong> can win.`,
      `بيدك ${size} أوراق. كل واحد ينزل ورقة، وهذي لمّة. اطلب عدد اللمّات اللي تتوقّع <strong>فريقك كله</strong> ياخذها من أصل ${size}.`),
    t('Starting to the dealer’s right, go counterclockwise once. Raise the highest bid or say <strong>Taf</strong> to pass.',
      'أول واحد يطلب اللي على يمين الموزّع، والدور عكس عقارب الساعة. لك طلب واحد، يا تزيد على أعلى طلب يا تقول <strong>طاف</strong>.'),
    old ? t('Bid from 5 (Bab) to 8 (Kout).', 'الطلب من 5 (باب) إلى 8 (كوت).')
      : t('Bid from 5 (Bab) to 9 (Bawan).', 'الطلب من 5 (باب) إلى 9 (باون).'),
    forceDealer
      ? t('If everyone passes to the dealer, the dealer is <strong>malzoom</strong> and must bid at least 5.',
        'إذا الكل قال طاف قبل الموزّع، يصير الموزّع <strong>ملزوم</strong> يطلب باب أو أكثر.')
      : t('If everyone passes, redeal with no score.', 'إذا الكل قال طاف، نوزّع من يديد وما نحسب نقاط.'),
    t('The highest bidder picks <strong>hokom</strong> (the trump suit) and plays first.',
      'صاحب أعلى طلب يختار <strong>الحكم</strong> وينزل أول ورقة.'),
  ], true)

  const ranks = old ? 'A K Q J 10 9 8 7' : players === 4 ? 'A K Q J 10 9 8 7 6' : 'A K Q J 10 … 2'
  const play = section(t('How do I win a trick?', 'شلون آخذ اللمّة؟'), [
    t('Follow the first card’s suit if you can. If you have none, play any card.',
      'نزّل من نفس نوع أول ورقة. إذا ما عندك من هالنوع، العب أي ورقة.'),
    t('The highest hokom wins. If nobody plays hokom, the highest card of the opening suit wins. The winner leads next.',
      'أقوى حكم ياخذ اللمّة. إذا ما نزل حكم، ياخذها أقوى كرت من نوع أول ورقة. اللي ياخذ اللمّة يبدأ اللي بعدها.'),
    t('Spades ♠ · Hearts ♥ · Diamonds ♦ · Clubs ♣', 'سبيت ♠ · هاص ♥ · ديمن ♦ · شيريا ♣'),
    `${t('High to low', 'من الأقوى للأضعف')} · <bdi dir="ltr">${ranks}</bdi>`,
    !old && players === 4 ? t('Only the black suits have sixes.', 'الستّة بس بالسبيت والشيريا.') : '',
    timer ? t(`You have ${timer} seconds per turn. A bot acts for you if time runs out.`,
      `لك ${timer} ثانية بكل دور. إذا خلص الوقت، الكمبيوتر يلعب عنك.`) : '',
  ])

  const byBid = t('On an 8 bid, the bidding team can lead the red joker. On 9, they can lead either joker.',
    'إذا طلب فريقكم 8، تقدرون تبدون بالأحمر. وإذا طلبتوا باون، تقدرون تبدون بأي جوكر.')
  const permission = {
    standard: byBid + ' ' + t('Anyone can lead either joker once the A, K, Q and J of hokom have all been played.',
      'وبعد ما ينزل <bdi dir="ltr">A K Q J</bdi> الحكم كلهم، أي لاعب يقدر يبدأ بأي جوكر.'),
    bid: byBid + ' ' + t('These are the only allowed leads.', 'غير جذي ما يصير تبدون بجوكر.'),
    ace: t('You can lead either joker after the ace of hokom falls. Whoever chose hokom can also lead a joker if they lack that ace.',
      'تقدر تبدأ بأي جوكر عقب ما ينزل آس الحكم. واللي اختار الحكم يقدر يبدأ بجوكر إذا ما عنده آس الحكم.'),
    all: t('Wait until every card of the hokom suit has been played before leading a joker.',
      'ما يصير تبدأ بجوكر إلا عقب ما تنزل كل أوراق نوع الحكم.'),
  }
  const jokers = old ? '' : section(t('When can I play a joker?', 'متى ألعب الجوكر؟'), [
    t('Red joker (Jeeker) beats the ace of hokom. The ace beats the black joker (Meeker), which beats all other hokom.',
      'الجيكر الأحمر أقوى من آس الحكم. والآس أقوى من الميكر الأسود، والميكر أقوى من باقي الحكم.'),
    t('You can respond with a joker even if you hold the opening suit. Both jokers count as hokom.',
      'تقدر تردّ بجوكر حتى لو عندك من نفس النوع. الجوكرين ينحسبون حكم.'),
    permission[jokerLead],
    t('A valid joker lead calls for hokom. If forced to lead a restricted joker, it cannot win. A second joker straight after it also loses. The first live card sets the suit.',
      'إذا بديت بجوكر مسموح، الباجي ينزلون حكم إذا عندهم. إذا اضطريت تبدأ بجوكر ممنوع، يموت وما ياخذ اللمّة، وإذا وراه جوكر ثاني يموت بعد. أول ورقة حيّة تحدّد النوع.'),
  ])

  const scores: [string, number, number][] = [
    [t('5 · Bab', '5 · باب'), 5, old ? 5 : 10],
    ['6', 6, old ? 6 : 12], ['7', 7, old ? 7 : 14],
    [old ? t('8 · Kout', '8 · كوت') : '8', old ? 31 : 8, old ? 8 : 16],
  ]
  if (forceDealer && !old) scores.unshift([t('5 · Malzoom', '5 · ملزوم'), 5, malzoom])
  if (!old) scores.push([t('9 · Bawan', '9 · باون'), 36, 18])
  const scoring = section(t('Points and winning', 'الحسبة والفوز'), [
    t('Only one team scores. Meet or beat your bid to score. Fall short and the other team scores.',
      'فريق واحد يحسب. إذا يبتوا طلبكم أو أكثر، النقاط لكم. إذا نقصتوا، النقاط للفريق الثاني.'),
    `<table><thead><tr><th>${t('Bid', 'الطلب')}</th><th>${t('Made', 'لكم إذا فزتوا')}</th><th>${t('Missed', 'لهم إذا خسرتوا')}</th></tr></thead><tbody>${scores
      .map(([bid, made, missed]) => `<tr><th scope="row">${bid}</th><td>${made}</td><td>${missed}</td></tr>`).join('')}</tbody></table>`,
    t('For example, bidding 6 and taking 7 earns 6 points.', 'مثلاً، إذا طلبتوا 6 وخذيتوا 7، تحسبون 6 نقاط.'),
    kout && target >= 51 ? t('Reach 51 or more while the other team has zero to win by <strong>Kout</strong>.',
      'إذا وصلتوا 51 أو أكثر والفريق الثاني صفر، تفوزون <strong>كوت</strong>.') : '',
    old || bawan === 'never' ? '' : bawan === 'first'
      ? t('Bid Bawan and take all nine tricks on the first deal to win instantly.', 'إذا طلبتوا باون بأول توزيعة وخذيتوا التسع لمّات، تفوزون على طول.')
      : t('Bid Bawan and take all nine tricks on any deal to win instantly.', 'إذا طلبتوا باون بأي توزيعة وخذيتوا التسع لمّات، تفوزون على طول.'),
  ])
  return intro + bidding + play + jokers + scoring
}
