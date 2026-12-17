import { callPoints, type Options } from './game/rules'
import { cardURL } from './cards'

/** Show one useful example first. The fine print follows the current table. */
export function guide(options: Options, ar: boolean): string {
  const { players, old, timer, target, forceDealer, jokerLead, kout, bawan } = options
  const t = (en: string, kw: string) => (ar ? kw : en)
  const section = (title: string, lines: string[]) =>
    `<details><summary>${title}</summary>${lines
      .filter(Boolean)
      .map((line) => (line.startsWith('<') ? line : `<p>${line}</p>`))
      .join('')}</details>`
  const cards = (names: string[], winner: number) =>
    `<div class="guide-hand" dir="ltr">${names
      .map(
        (card, index) =>
          `<img class="${index === winner ? 'best' : ''}" src="${cardURL(card)}" alt="${card === 'JR' ? t('Red joker', 'الجيكر') : card === 'JB' ? t('Black joker', 'الميكر') : card}">`,
      )
      .join('')}</div>`
  const size = old ? 8 : 9
  const mode = old ? t('Old Kout', 'كوت قديم') : players === 4 ? t('Bo 4', 'بو أربعة') : t('Bo 6', 'بو ستة')
  const team =
    players === 4
      ? t('Across from you is your teammate.', 'رفيجك اللي قبالك.')
      : t('Your teammates sit two seats away on either side.', 'بينك وبين كل واحد من ربعك لاعب.')
  const intro = `<div class="guide-tip">
    <strong>${mode} · ${t('First to', 'نلعب لي')} ${target}</strong>
    <p>${team} ${t('Everyone plays one card. Whoever plays the strongest card takes the hand.', 'كل واحد ينزّل ورقة، واللي ياكلهم ياخذ لمّة.')}</p>
    ${cards(players === 4 ? ['8H', 'AH', '7S', 'JH'] : ['8H', 'AH', '7S', 'JH', '4H', 'QD'], 2)}
    <p>${t('Spades are trumps here. The 7♠ beats even the ace of hearts!', 'هني السبيت حكم. شفت شلون سبعة السبيت قصّت على إكّة الهاص؟')}</p>
    <button class="gold" data-do="learn">${t('Play a deal with tips', 'جرّبها معاي خطوة بخطوة')}</button>
  </div>`

  const bidding = section(t('What do I call?', 'جم أطلب؟'), [
    t(
      `You have ${size} cards. Call how many hands your team can take together.`,
      `عندك ${size} ورقات. جم لمّة تقدر تاخذ إنت وربعك؟ هذا طلبك.`,
    ),
    old
      ? t('Start at five and go up to eight.', 'أقل شي باب، يعني خمس. وأعلى شي كوت، يعني الثمان كلّهم.')
      : t(
          'Start at five. Think you can take every hand? Call all nine.',
          'الباب خمس لمّات. تقدرون تاخذون التسع؟ قول باون!',
        ),
    t(
      'The player to the dealer’s right goes first. You each get one turn. Go higher or pass.',
      'أول واحد يطلب اللي يمين الموزّع، وكل واحد له مرّة. يا تزيد يا تقول طاف.',
    ),
    forceDealer
      ? t(
          'If everyone passes, the dealer has to call at least five.',
          'إذا الكل قال طاف، الموزّع ملزوم بباب أو أكثر.',
        )
      : t('If everyone passes, deal again. Nobody scores.', 'إذا الكل طاف نوزّع من يديد، وماكو نقاط.'),
    t('The highest caller chooses trumps and plays the first card.', 'اللي طلب أكثر شي يحكّم وينزّل أول ورقة.'),
  ])

  const ranks = old ? 'A K Q J 10 9 8 7' : players === 4 ? 'A K Q J 10 9 8 7 6' : 'A K Q J 10 … 2'
  const play = section(t('Who takes the hand?', 'منو ياخذ اللمّة؟'), [
    t(
      'Someone led hearts? Play a heart if you have one. No hearts? Play anything, even a trump.',
      'بلّشوا بهاص؟ نزّل هاص إذا عندك. ما عندك؟ نزّل اللي تبي، وتقدر تقصّ بالحكم.',
    ),
    t(
      'The highest trump wins. No trumps? The highest card in the first suit wins. Take a hand and you go first next time.',
      'أقوى حكم ياكل. محد قصّ؟ أكبر ورقة من نفس نوع أول ورقة تاخذ اللمّة. وإذا خذيتها، إنت تبلّش اللي بعدها.',
    ),
    t('Spades ♠ · Hearts ♥ · Diamonds ♦ · Clubs ♣', 'سبيت ♠ · هاص ♥ · ديمن ♦ · شيريا ♣'),
    `${t('High to low', 'من الكبير للصغير')} · <bdi dir="ltr">${ranks}</bdi>`,
    !old && players === 4 ? t('Only the black suits have sixes.', 'الستّة بس بالسبيت والشيريا.') : '',
    timer
      ? t(
          `You have ${timer} seconds per turn. If time runs out, the game plays for you.`,
          `لك ${timer} ثانية بدورك. إذا خلص الوقت نلعب عنك.`,
        )
      : '',
  ])

  const byBid = t(
    'Your team called eight? You can open with red. Called nine? Either joker can lead.',
    'طلبتوا 8؟ تقدرون تبلّشون بالجيكر الأحمر. طلبتوا باون؟ تقدرون تبلّشون بأي واحد.',
  )
  const permission = {
    standard:
      byBid +
      ' ' +
      t(
        'Once the ace, king, queen and jack of trumps are out, anyone can lead either joker.',
        'وعقب ما ينزلون <bdi dir="ltr">A K Q J</bdi> الحكم كلّهم، أي واحد يقدر يبلّش بأي جوكر.',
      ),
    bid: byBid + ' ' + t('Otherwise, wait for someone else to lead.', 'غير جذي، خلّهم حق الرد.'),
    ace: t(
      'Anyone can lead a joker once the trump ace is out. If you chose trumps and don’t have that ace, you can lead either joker right away.',
      'تقدر تبلّش بأي جوكر عقب ما تنزل إكّة الحكم. وإنت إذا حكّمت وما عندك الإكّة، تقدر تبلّش بأي واحد من أولها.',
    ),
    all: t(
      'Wait until every card in the trump suit is out before leading either joker.',
      'ما تبلّش بجوكر إلا عقب ما ينزل الحكم كلّه.',
    ),
  }
  const jokers = old
    ? ''
    : section(t('What about jokers?', 'والجيكر والميكر؟'), [
        cards(['JR', 'AS', 'JB'], 0),
        t(
          'The red joker beats the trump ace. The ace beats the black joker, which beats all other trumps.',
          'الجيكر الأحمر ياكل إكّة الحكم. والإكّة تاكل الميكر الأسود، والميكر ياكل باجي الحكم.',
        ),
        t(
          'Both jokers count as trumps. You can play one on any card, even when you have the same suit.',
          'الاثنين ينحسبون حكم، وتقدر تردّ بأي واحد حتى لو عندك من نفس النوع.',
        ),
        permission[jokerLead],
        t(
          'When a joker leads, follow with a trump if you can. Forced to lead a joker too early? It can’t win. A second joker right after it is out too. The next live card sets the suit.',
          'إذا بلّشوا بجوكر، نزّل حكم إذا عندك. انجبرت تفتح بجوكر قبل وقته؟ يطيح، وإذا وراه جوكر ثاني يطيح بعد. أول ورقة عقبهم نمشي على نوعها.',
        ),
      ])

  const scoreRow = (bid: number, label = String(bid), malzoom = false) => {
    const call = { options, bid, malzoom }
    return `<tr><th scope="row">${label}</th><td>${t('You get', 'لكم')} ${callPoints(call, true)}</td><td>${t('They get', 'لهم')} ${callPoints(call, false)}</td></tr>`
  }
  const scoring = section(t('How do we score?', 'شلون نحسب؟'), [
    t(
      'The deal ends as soon as you make your call or the other team stops you. Only one team scores.',
      'أول ما تييبون طلبكم أو يكسرونه، تخلص التوزيعة. النقاط لفريق واحد بس.',
    ),
    old
      ? t(
          'Call six? Take six hands for 6 points. If they take three first, they get 6.',
          'طلبتوا ست؟ خذوا ست لمّات ولكم 6 نقاط. إذا سبقوكم بثلاث، لهم 6.',
        )
      : t(
          'Call six? Take six hands for 6 points. If they take four first, they get double — 12 points.',
          'طلبتوا ست؟ خذوا ست لمّات ولكم 6 نقاط. إذا سبقوكم بأربع، لهم الدبل، 12 نقطة.',
        ),
    `<table><thead><tr><th>${t('Your call', 'طلبكم')}</th><th>${t('You make it', 'إذا يبتوه')}</th><th>${t('They stop you', 'إذا انكسر')}</th></tr></thead><tbody>
      ${forceDealer && !old ? scoreRow(5, t('Forced 5', '5 · ملزوم'), true) : ''}
      ${scoreRow(5, t('5', '5 · باب'))}${scoreRow(6)}${scoreRow(7)}
      ${scoreRow(8, old ? t('8 · All eight', '8 · كوت') : '8')}
      ${old ? '' : scoreRow(9, t('9 · All nine', '9 · باون'))}
    </tbody></table>`,
    kout && target >= 51
      ? t(
          'Reach 51 or more while they’re still on zero and you win by shutout.',
          'وصلتوا 51 أو أكثر وهم على الصفر؟ كوت، فزتوا!',
        )
      : '',
    old || bawan === 'never'
      ? ''
      : bawan === 'first'
        ? t(
            'Call all nine and take them on the first deal for an instant win.',
            'طلبتوا باون من أول توزيعة ويبتوها؟ فزتوا على طول.',
          )
        : t(
            'Call all nine and take them on any deal for an instant win.',
            'باون بأي توزيعة، إذا يبتوها تفوزون على طول.',
          ),
  ])
  return intro + bidding + play + jokers + scoring
}
