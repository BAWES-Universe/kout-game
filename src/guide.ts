import { callPoints, type Options } from './game/rules'
import { cardURL } from './cards'

/** Show one useful example first. The fine print follows the current table. */
export function guide(options: Options, ar: boolean, trailingDeals = true): string {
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
    <p>${t('Spades are Hokom here. Even the 7♠ beats the ace of hearts!', 'هني السبيت حكم. شفت شلون سبعة السبيت قصّت على إكّة الحاس؟')}</p>
    <button class="gold" data-do="learn">${t('Play a deal with tips', 'جرّبها معاي خطوة بخطوة')}</button>
  </div>`

  const bidding = section(t('What do I call?', 'جم أطلب؟'), [
    t(
      `You have ${size} cards. Call how many hands your team can take together.`,
      `عندك ${size} ورقات. جم لمّة تقدر تاخذ إنت وربعك؟ هذا طلبك.`,
    ),
    old
      ? t(
          'Bab means five. Kout means eight, every hand in the deal.',
          'أقل شي باب، يعني خمس. وأعلى شي كوت، يعني الثمان كلّهم.',
        )
      : t(
          'Bab means five. Think you can take every hand? Call Bawan for nine!',
          'الباب خمس لمّات. تقدرون تاخذون التسع؟ قول باون!',
        ),
    trailingDeals
      ? t(
          'The team behind deals. The team ahead gets the first call.',
          'التوزيع على اللي ورا، وأول طلب حق اللي جدام.',
        )
      : '',
    t(
      'Start on the dealer’s right and go counterclockwise. The dealer calls last. You get one turn to raise or say Taf.',
      'نبلّش من يمين الموزّع وندور عكس عقارب الساعة. الموزّع آخر واحد يطلب. لك مرّة وحدة، يا تزيد يا تقول طاف.',
    ),
    forceDealer
      ? t(
          'If everyone says Taf, the dealer is Malzoom and must call Bab or higher.',
          'إذا الكل قال طاف، الموزّع ملزوم بباب أو أكثر.',
        )
      : t('If everyone passes, deal again. Nobody scores.', 'إذا الكل طاف نوزّع من يديد، وماكو نقاط.'),
    t(
      'The highest caller picks Hokom, the suit that beats all others, and plays first.',
      'اللي طلب أكثر شي يحكّم وينزّل أول ورقة.',
    ),
  ])

  const ranks = old ? 'A K Q J 10 9 8 7' : players === 4 ? 'A K Q J 10 9 8 7 6' : 'A K Q J 10 … 2'
  const play = section(t('Who takes the hand?', 'منو ياخذ اللمّة؟'), [
    t(
      old
        ? 'Someone led hearts? Play a heart if you have one. No hearts? Play any card, even Hokom.'
        : 'Hearts led? Play a heart or either joker. No hearts? Play any card.',
      old
        ? 'بلّشوا بحاس؟ نزّل حاس إذا عندك. ما عندك؟ نزّل اللي تبي، وتقدر تقصّ بالحكم.'
        : 'طلبوا حاس؟ نزّل حاس أو جيكر أو ميكر. ما عندك حاس؟ قطّ اللي تبي.',
    ),
    t(
      'The strongest Hokom wins. No Hokom? The highest card in the first suit wins. Take a hand and you go first next time.',
      'أقوى حكم ياكل. محد قصّ؟ أكبر ورقة من نفس نوع أول ورقة تاخذ اللمّة. وإذا خذيتها، إنت تبلّش اللي بعدها.',
    ),
    t('Spades ♠ · Hearts ♥ · Diamonds ♦ · Clubs ♣', 'سبيت ♠ · حاس ♥ · ديمن ♦ · كلفس ♣'),
    `${t('High to low', 'من الكبير للصغير')} · <bdi dir="ltr">${ranks}</bdi>`,
    !old && players === 4 ? t('Only the black suits have sixes.', 'الستّة بس بالسبيت والكلفس.') : '',
    timer
      ? t(
          `You have ${timer} seconds per turn. If time runs out, the game plays for you.`,
          `لك ${timer} ثانية بدورك. إذا خلص الوقت نلعب عنك.`,
        )
      : '',
  ])

  const byBid = t(
    'Your team called eight? You can open with red. Called Bawan? You can open with either joker.',
    'طلبتوا 8؟ تقدرون تبلّشون بالجيكر الأحمر. طلبتوا باون؟ تقدرون تبلّشون بأي واحد.',
  )
  const permission = {
    bawan: t(
      'Only the team that called Bawan (9) can open with a joker. A call of 8 doesn’t count. Neither does playing out the ace, king, queen and jack of Hokom.',
      'بس اللي طلبوا باون (9) يقدرون يفتحون بالجيكر أو الميكر. غير جذي خلّهم للرد، حتى لو طلبتوا 8 أو نزلوا كبار الحكم كلّهم.',
    ),
    standard:
      byBid +
      ' ' +
      t(
        'Once the ace, king, queen and jack of Hokom are out, anyone can lead either joker.',
        'وعقب ما ينزلون كبار الحكم الأربعة، أي واحد يقدر يبلّش بأي جوكر.',
      ),
    bid: byBid + ' ' + t('Otherwise, wait for someone else to lead.', 'غير جذي، خلّهم حق الرد.'),
    ace: t(
      'Anyone can lead a joker once the Hokom ace is out. If you picked Hokom and don’t have that ace, you can lead either joker right away.',
      'تقدر تبلّش بأي جوكر عقب ما تنزل إكّة الحكم. وإنت إذا حكّمت وما عندك الإكّة، تقدر تبلّش بأي واحد من أولها.',
    ),
    all: t(
      'Wait until every card in the Hokom suit is out before leading either joker.',
      'ما تبلّش بجوكر إلا عقب ما ينزل الحكم كلّه.',
    ),
  }
  const jokers = old
    ? ''
    : section(t('When can I play a joker?', 'متى أنزّل الجيكر أو الميكر؟'), [
        cards(['JR', 'AS', 'JB'], 0),
        t(
          'The red joker beats the Hokom ace. The ace beats the black joker, which beats the rest of Hokom.',
          'الجيكر الأحمر ياكل إكّة الحكم. والإكّة تاكل الميكر الأسود، والميكر ياكل باجي الحكم.',
        ),
        t(
          'You can reply with either joker, even if you have the suit. You never have to play one to follow Hokom.',
          'تقدر تردّ بالجيكر أو الميكر حتى لو عندك من نفس النوع. ومو مجبور تنزّلهم حتى لو طلبوا الحكم.',
        ),
        t(
          'Spades are Hokom. Your partner’s ace is winning and you have no spades. You can drop a club and save your joker.',
          'الحكم سبيت ورفيجك ماكلها بالإكّة. ما عندك سبيت؟ قطّ كلفس وخلّ جوكرك حق بعدين.',
        ),
        permission[jokerLead],
        t(
          'A live joker opening asks for the Hokom suit. Out of that suit? Play any card.',
          'إذا فتحوا بجوكر وما خاس، كأنّهم طلبوا الحكم. ما عندك من نوعه؟ قطّ اللي تبي.',
        ),
        t(
          'Forced to open with a joker when you’re out of other cards? If the lead isn’t allowed, the joker dies and can’t win. A second joker straight after it dies too. The next live card sets the suit.',
          'دورك تفتح وما بقى غير الجوكر؟ إذا ما لك حق تفتح فيه، يخيس! ما ياكل اللمّة. وإذا نزل وراه جوكر ثاني يخيس بعد. نمشي على نوع أول ورقة عقبهم.',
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
      ${forceDealer && !old ? scoreRow(5, t('5 · Malzoom', '5 · ملزوم'), true) : ''}
      ${scoreRow(5, t('5 · Bab', '5 · باب'))}${scoreRow(6)}${scoreRow(7)}
      ${scoreRow(8, old ? t('8 · Kout', '8 · كوت') : '8')}
      ${old ? '' : scoreRow(9, t('9 · Bawan', '9 · باون'))}
    </tbody></table>`,
    kout && target >= 51
      ? t(
          'Reach 51 or more while they’re on zero? That’s Kout. You win!',
          'وصلتوا 51 أو أكثر وهم على الصفر؟ كوت، فزتوا!',
        )
      : '',
    old || bawan === 'never'
      ? ''
      : bawan === 'first'
        ? t(
            'Make Bawan on the first deal and you win the whole game.',
            'طلبتوا باون من أول توزيعة ويبتوه؟ فزتوا على طول.',
          )
        : t(
            'Make Bawan on any deal and you win the whole game.',
            'باون بأي توزيعة، إذا يبتوه تفوزون على طول.',
          ),
  ])
  const dealer = section(t('Who deals next?', 'منو يوزّع؟'), [
    t(
      'We draw for the first deal. High card deals.',
      'أول توزيعة نسحب ورقة لكل واحد. اللي تطلع له أكبر ورقة يوزّع.',
    ),
    trailingDeals
      ? t(
          'After that, the team behind deals and the team ahead gets the first call. It goes to the player on the dealer’s right.',
          'عقبها التوزيع على الفريق المتأخّر، وأول طلب حق الفريق المتقدّم. يطلب اللي على يمين الموزّع.',
        )
      : t(
          'This game started under the earlier rule. After each deal, the player on the dealer’s right deals next.',
          'هاللعبة بدت على القانون القديم. عقب كل توزيعة يوزّع اللي على يمين الموزّع.',
        ),
    trailingDeals
      ? t(
          'Still behind or tied? The same player deals again. Only when their team pulls ahead does the deal move one seat to the right.',
          'بعدكم ورا أو تعادلتوا؟ نفس الموزّع يكمّل. بس إذا سبقتوا، يوزّع اللي على يمينه.',
        )
      : '',
    trailingDeals && !forceDealer
      ? t('Everyone said Taf? Same dealer, same score.', 'الكل طاف؟ نفس الموزّع والنتيجة مثل ما هي.')
      : '',
    t('Hamam? Same dealer, fresh cards.', 'طلع حمام؟ نفس الموزّع يوزّع من يديد.'),
  ])
  const hamam = section(t('What’s Hamam?', 'شنو يعني حمام؟'), [
    old
      ? t(
          'Only number cards, with no jack, queen, king or ace? That’s Hamam!',
          'ورقك كلّه أرقام، ما عندك لا ولد ولا بنت ولا شايب ولا إكّة؟ هذا حمام!',
        )
      : t(
          'Only number cards, with no jack, queen, king, ace or joker? That’s Hamam!',
          'ورقك كلّه أرقام؟ لا ولد ولا بنت ولا شايب ولا إكّة، ولا جيكر ولا ميكر؟ هذا حمام!',
        ),
    t(
      'If anyone gets Hamam, the same dealer deals again for everyone before the first call. No points. If it happens again, we deal again.',
      'إذا طلع حمام عند أي واحد، نفس الموزّع يوزّع للكل من يديد قبل لا نطلب. ماكو نقاط، وإذا تكرّرت نعيدها.',
    ),
  ])
  return intro + bidding + play + jokers + scoring + dealer + hamam
}
