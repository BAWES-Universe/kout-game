import type { Player, Profile } from '../session'
import {
  deck, handTarget, isJoker, lead, legalCards, playOf, rank, suit, suits, winner,
  type Action, type Card, type Options, type PlayContext, type Suit, type View,
} from './rules'

// Portrait order is shared by the table, the lobby and saved rooms.
export const botNames = [
  ['Bader', 'بدر'],
  ['Fahad', 'فهد'],
  ['Noura', 'نورة'],
  ['Bu Rashid', 'بو راشد'],
  ['Danah', 'دانة'],
  ['Salem', 'سالم'],
  ['Um Bader', 'أم بدر'],
  ['Jassim', 'جاسم'],
] as const

export function botProfile(seat: number, humanAvatar: number): Profile {
  const avatar = seat === humanAvatar ? 0 : seat
  return { name: botNames[avatar][0], avatar }
}

export function botPlayers(options: Options, humanAvatar = 0): Player[] {
  return Array.from({ length: options.players }, (_, seat) => ({
    ...botProfile(seat, humanAvatar), bot: true, connected: true,
  }))
}

// Sampling is reproducible from the information available to this seat. Never
// consult the seed, the commitment, real opponents' hands, or a global RNG.
function sampler(v: View) {
  let state = v.seat + 31 * v.round + 173 * v.tricks.length + 1
  for (const card of v.hand) {
    for (const c of card) state = Math.imul(state ^ c.charCodeAt(0), 16777619)
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const sameTeam = (a: number, b: number) => a >= 0 && b >= 0 && a % 2 === b % 2
const trumpCard = (card: Card, trump: Suit) => isJoker(card) || suit(card) === trump
function value(card: Card, trump: Suit) {
  if (card === 'JR') return 36
  if (card === 'A' + trump) return 35
  if (card === 'JB') return 34
  return rank(card) + (suit(card) === trump ? 20 : 0)
}

function bestSuit(v: View) {
  let best = -Infinity
  let trump: Suit = 'S'
  for (const s of suits) {
    const cards = v.hand.filter(c => suit(c) === s)
    const strength = cards.reduce((n, c) => n + Math.max(0, rank(c) - 10) ** 1.4, 0)
    const short = !v.options.old && v.options.players === 4 && (s === 'H' || s === 'D')
    const score = 6 * cards.length + strength + Number(short)
    if (score > best) {
      best = score
      trump = s
    }
  }
  return trump
}

// A quick estimate for the lighter levels. Long trumps can yield tricks even
// with low ranks. Side aces may be cut. Allow for support from the other seats.
function estimate(v: View, trump: Suit) {
  let tricks = v.options.players === 6 ? 2.55 : 1.78
  const trumps = v.hand.filter(c => trumpCard(c, trump)).length
  for (const c of v.hand) {
    if (c === 'JR') tricks += 1
    else if (c === 'JB') tricks += .81
    else if (suit(c) === trump) tricks += rank(c) >= 13 ? .7 : .28
    else if (rank(c) === 14) tricks += .68
    else if (rank(c) === 13) tricks += .21
  }
  return tricks + Math.max(0, trumps - 3) * .34
}

function bid(v: View, difficulty: Options['difficulty']): number {
  const offers = v.legal.flatMap(a => a.type === 'bid' ? [a.bid] : [])
  let best = offers[0]
  const partner = sameTeam(v.maker, v.seat)
  const trump = bestSuit(v)
  // For the rare all-trump hand even a beginner can see the chance of a
  // sweep. Run it out instead of applying the everyday point estimate.
  if (difficulty !== 'hard' && !v.hand.every(c => trumpCard(c, trump))) {
    const aim = Math.floor(estimate(v, trump) + (difficulty === 'easy' ? sampler(v)() * 1.8 - .4 : -.03))
    for (const n of offers) if (n <= aim && (!partner || n === v.hand.length)) best = n
    return best
  }

  // Estimate the *team's* chance at every legal contract in plausible deals.
  // Failed contracts cost double. Don't steal a teammate's bid except for a
  // strong sweep. A forced dealer has little incentive to raise above bāb.
  const counts = Array<number>(10).fill(0)
  const hand = { ...v, maker: v.seat, trump, bid: Math.max(5, v.bid + 1) }
  const worlds = sampleHands(v, 48)
  // A sweep can fail on eight purely because the last joker dies. Price
  // Bawan with its own lead permissions, even when the first offer is Bab.
  const bawan = v.options.jokerLead === 'bawan' && !v.options.old && hand.bid < 9
    ? { ...hand, bid: 9 } : null
  for (const cards of worlds) {
    const taken = simulate(hand, cards)
    for (let n = 5; n <= Math.min(taken, 8); n++) counts[n]++
    if ((bawan ? simulate(bawan, cards) : taken) === 9) counts[9]++
  }
  const us = v.seat % 2
  const toWin = (team: number) =>
    Math.min(v.options.target, v.options.kout && !v.scores[1 - team] ? 51 : Infinity) - v.scores[team]
  for (const n of offers) {
    if (!n) continue
    const sweep = n === v.hand.length
    if (partner && !sweep) continue
    const chance = counts[n] / worlds.length
    const threshold = sweep ? .61 : n === 5 ? .66 : .8
    const closeOut = (best < toWin(us) && n >= toWin(us)) || (!partner && v.bid >= toWin(1 - us))
    const atRisk = n * (v.options.old ? 1 : 2) >= toWin(1 - us)
    const risk = (v.options.old ? -.1 : 0) + (v.bid ? -.08 : 0)
      + (partner ? .18 : 0) + (best === 5 && v.malzoom ? .08 : 0)
      + (closeOut ? -.12 : atRisk ? .08 : 0)
    if (chance >= threshold + risk) best = n
  }
  return best
}

// Keep obvious discards out of both Easy's random choices and Expert's
// simulations. Neither should spend a winner simply to change who leads.
function tactic(v: PlayContext, legal: Card[], oneToGo = false): { card: Card; fixed?: boolean } {
  if (legal.length === 1) return { card: legal[0] }
  const trump = v.trump!
  let low = legal[0]
  for (const card of legal) if (value(card, trump) < value(low, trump)) low = card
  const led = lead(v.trick, trump)
  if (led) {
    const winningSeat = winner(v.trick, trump)
    const winning = v.trick.find(p => p.seat === winningSeat)!
    const beats = legal.filter(c => (suit(c) === led || trumpCard(c, trump))
      && value(c, trump) > value(winning.card, trump))
    const partner = sameTeam(winningSeat, v.seat)
    // Protect a partner's winning Hokom even when every ordinary reply
    // would overtake it. This choice also takes precedence over Easy's roll.
    if (partner && led === trump && legal.some(isJoker)) {
      const plain = legal.filter(c => !isJoker(c))
      if (plain.length) {
        const card = plain.reduce((a, b) => rank(a) <= rank(b) ? a : b)
        return { card, fixed: true }
      }
    }
    // Cash a joker before we run out of ordinary cards to open with.
    const canOpen = v.bid === 9 && sameTeam(v.maker, v.seat)
    if (v.options.jokerLead === 'bawan' && !canOpen && (!partner || beats.length === legal.length)) {
      const cash = beats.filter(isJoker)
      const plain = v.hand.filter(c => !isJoker(c))
      if (cash.length && plain.length && (plain.length === 1 || plain.every(c => suit(c) === trump))) {
        const ace = 'A' + trump
        const safeBlack = v.trick.length === v.options.players - 1 ||
          v.hand.includes(ace) || v.tricks.some(t => t.some(p => p.card === ace))
        const card = cash.length === 2 ? (safeBlack ? 'JB' : 'JR') : cash[0]
        if (card === 'JB' && !safeBlack) {
          // One more closes the deal. If they cut our ace with theirs,
          // the black joker can win on the reply instead of being wasted.
          if (oneToGo && beats.includes('A' + led)) return { card: 'A' + led, fixed: true }
          return { card }
        }
        return { card, fixed: plain.length === 1 }
      }
    }
    if (partner || !beats.length) {
      // Discard by rank, keeping equal-rank Hokom. Don't cut a partner's
      // winner just because our trump has a smaller number.
      for (const card of legal) {
        if (rank(card) < rank(low) && !beats.includes(card)) low = card
      }
      return { card: low, fixed: true }
    }
    const cheapest = beats.reduce((a, b) => value(a, trump) < value(b, trump) ? a : b)
    if (v.trick.length === v.options.players - 1) return { card: cheapest }
    return { card: beats.find(c => suit(c) === led && rank(c) === 14) ?? cheapest }
  }

  // Lead established winners. Prefer drawing out trumps for the declaring side.
  const seen = new Set(v.tricks.flat().map(p => p.card))
  const accounted = (c: Card) => seen.has(c) || v.hand.includes(c)
  const redGone = v.options.old || accounted('JR')
  const blackGone = v.options.old || accounted('JB')
  let best = -Infinity
  let result = low
  const attack = sameTeam(v.maker, v.seat)
  for (const c of legal) {
    const s = suit(c)
    const isTrump = trumpCard(c, trump)
    if (isJoker(c) && playOf(v, c).dead) continue
    const top = c === 'JR' || (c === 'JB' ? accounted('A' + trump)
      : ['A','K','Q','J','10','9','8','7','6','5','4','3'].slice(0, 14 - rank(c))
        .every(r => accounted(r + s)))
    const covered = isTrump && !isJoker(c) && (!redGone || (rank(c) < 14 && !blackGone))
    let score = top ? (covered || (c === 'JB' && !redGone) ? 10 : 24) : -rank(c)
    if (isTrump) score += attack ? 6 : -9
    if (!isTrump && v.hand.filter(k => suit(k) === s).length === 1) score += 2
    if (score > best) {
      best = score
      result = c
    }
  }
  return { card: result }
}

// Reconstruct *possible* hands using only public evidence. A joker can always
// interrupt a trick, so it never proves a void. A plain discard does.
export function sampleHands(v: View, count: number): Card[][][] {
  const random = sampler(v)
  const voids = v.counts.map(() => new Set<Suit>())
  const seen = new Set(v.hand)
  for (const trick of [...v.tricks, v.trick]) {
    const led = v.trump && lead(trick, v.trump)
    for (const { card, seat } of trick) {
      seen.add(card)
      if (led && !isJoker(card) && suit(card) !== led) voids[seat].add(led)
    }
  }
  const unseen = deck(v.options).filter(c => !seen.has(c)).map(card => {
    // A discard on Hokom rules out only that printed suit. Both jokers
    // remain possible, including for a caller who has run out of Hokom.
    const s = suit(card)
    const weight = v.counts.map((_, seat) => {
      if (seat === v.seat || (s && voids[seat].has(s))) return 0
      if (seat === v.maker && v.trump && trumpCard(card, v.trump) && !v.malzoom) return 1.75
      return v.bids[seat] && rank(card) >= 13 ? 1.22 : 1
    })
    return { card, weight, choices: weight.filter(Boolean).length, order: 0 }
  })
  // Assign the most restricted cards first, then weight eligible seats by
  // their remaining slots. Reject a sample if an impossible allocation occurs.
  const worlds: Card[][][] = []
  attempts: for (let t = 0; t < count * 3 && worlds.length < count; t++) {
    for (const entry of unseen) entry.order = entry.choices + random()
    unseen.sort((a, b) => a.order - b.order)
    const hands = v.counts.map((_, seat) => seat === v.seat ? v.hand.slice() : [] as Card[])
    const slots = v.counts.slice()
    for (const { card, weight } of unseen) {
      let total = 0
      for (let i = 0; i < slots.length; i++) total += weight[i] * slots[i]
      let ticket = total * random()
      for (let i = 0; i < slots.length; i++) {
        ticket -= weight[i] * slots[i]
        if (ticket < 0) {
          hands[i].push(card)
          slots[i]--
          break
        }
      }
      if (ticket >= 0) continue attempts
    }
    worlds.push(hands)
  }
  return worlds
}

// Play through one hypothetical deal. Each simulated seat sees only its own
// cards when choosing a reply. Search all responses with alpha-beta pruning
// for the last two tricks (three in Bo 4), where the tree is bounded.
function simulate(v: View, world: Card[][], opening?: Card) {
  const cards = world.map(hand => hand.slice())
  const n = v.options.players
  const exact = v.hand.length <= (n === 4 ? 3 : 2)
  const state: PlayContext = {
    seat: v.seat, hand: cards[v.seat], trick: v.trick.slice(), tricks: v.tricks.slice(),
    maker: v.maker, bid: v.bid, options: v.options, trump: v.trump,
  }
  function search(seat: number, taken: number, alpha: number, beta: number, first?: Card): number {
    const hand = cards[seat]
    if (!hand.length) return taken
    const trick = state.trick
    state.seat = seat
    state.hand = hand
    const legal = first ? [first] : legalCards(state)
    const moves = exact ? legal : [tactic(state, legal).card]
    const ours = sameTeam(seat, v.seat)
    let best = ours ? -1 : 10
    for (const card of moves) {
      state.seat = seat
      state.hand = hand
      trick.push(playOf(state, card))
      const index = hand.indexOf(card)
      hand.splice(index, 1)
      let score: number
      if (trick.length === n) {
        const next = winner(trick, v.trump!)
        state.tricks.push(trick)
        state.trick = []
        score = search(next, taken + Number(sameTeam(next, v.seat)), alpha, beta)
        state.trick = trick
        state.tricks.pop()
      } else {
        score = search((seat + 1) % n, taken, alpha, beta)
      }
      hand.splice(index, 0, card)
      trick.pop()
      if (ours) {
        best = Math.max(best, score)
        alpha = Math.max(alpha, best)
      } else {
        best = Math.min(best, score)
        beta = Math.min(beta, best)
      }
      if (alpha >= beta) break
    }
    return best
  }
  return search(v.seat, v.won[v.seat % 2], -1, 10, opening)
}

function plan(v: View, legal: Card[], preferred: Card) {
  const count = Math.min(48, Math.floor(144 / legal.length))
  const worlds = sampleHands(v, count)
  const required = handTarget(v, v.seat % 2)
  let best = -Infinity
  let choice = preferred
  for (const card of legal) {
    let score = card === preferred ? .08 * worlds.length : 0
    for (const cards of worlds) {
      const tricks = simulate(v, cards, card)
      // Fulfilling or setting the contract matters more than overtricks.
      score += tricks + (tricks >= required ? 5 : 0)
    }
    if (score > best) {
      best = score
      choice = card
    }
  }
  return worlds.length ? choice : preferred
}

export function chooseAction(v: View, difficulty: Options['difficulty']): Action {
  if (!v.legal.length) throw new Error('No legal action for this seat')
  if (v.legal.length === 1) return v.legal[0]
  if (v.phase === 'bid') return { type: 'bid', bid: bid(v, difficulty) }
  if (v.phase === 'trump') return { type: 'trump', suit: bestSuit(v) }
  let legal = v.legal.flatMap(a => a.type === 'play' ? [a.card] : [])
  // A joker behind a dead opening also dies. Even Easy should set a
  // live suit instead, and keep the red if both jokers are stranded.
  if (v.trick.length && !lead(v.trick, v.trump!)) {
    const live = legal.filter(c => !isJoker(c))
    if (live.length) legal = live
  }
  if (legal.every(isJoker) && playOf(v, legal[0]).dead) {
    return { type: 'play', card: legal.includes('JB') ? 'JB' : 'JR' }
  }
  const team = v.seat % 2
  const { card: preferred, fixed } = tactic(v, legal, v.won[team] + 1 === handTarget(v, team))
  if (fixed) return { type: 'play', card: preferred }
  const random = sampler(v)
  if (difficulty === 'easy' && random() < .55) return { type: 'play', card: legal[Math.floor(random() * legal.length)] }
  return { type: 'play', card: difficulty === 'hard' ? plan(v, legal, preferred) : preferred }
}
