import type { Player, Profile } from '../session'
import {
  deck,
  handTarget,
  isJoker,
  lead,
  legalCards,
  playOf,
  rank,
  suit,
  winner,
  type Action,
  type Card,
  type Options,
  type PlayContext,
  type Suit,
  type View,
} from './rules'

import { auction } from './auction'
import { forecast } from './forecast'
import { sampleHands, sampler } from './inference'
export { sampleHands } from './inference'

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
    ...botProfile(seat, humanAvatar),
    bot: true,
    connected: true,
  }))
}

const sameTeam = (a: number, b: number) => a >= 0 && b >= 0 && a % 2 === b % 2
const trumpCard = (card: Card, trump: Suit) => isJoker(card) || suit(card) === trump
function value(card: Card, trump: Suit) {
  if (card === 'JR') return 36
  if (card === 'A' + trump) return 35
  if (card === 'JB') return 34
  return rank(card) + (suit(card) === trump ? 20 : 0)
}

// Track promoted cards, including the black joker, which sits *below*
// the Hokom ace. A higher card still in our hand controls the same run.
function masters(v: PlayContext) {
  const trump = v.trump!
  const known = new Set(v.hand)
  for (const trick of v.tricks) for (const p of trick) known.add(p.card)
  for (const p of v.trick) known.add(p.card)
  const outside = { S: 0, H: 0, D: 0, C: 0 }
  for (const c of deck(v.options)) {
    if (known.has(c)) continue
    const s = suit(c) ?? trump
    outside[s] = Math.max(outside[s], value(c, trump))
  }
  return (c: Card) => value(c, trump) > outside[suit(c) ?? trump]
}

function tactic(v: PlayContext, legal: Card[], oneToGo = false): { card: Card; fixed?: boolean } {
  if (legal.length === 1) return { card: legal[0], fixed: true }
  const trump = v.trump!
  let low = legal[0]
  for (const card of legal) if (value(card, trump) < value(low, trump)) low = card
  const led = lead(v.trick, trump)
  const master = masters(v)
  if (led) {
    const winningSeat = winner(v.trick, trump)
    const winning = v.trick.find((p) => p.seat === winningSeat)!
    const beats = legal.filter(
      (c) => (suit(c) === led || trumpCard(c, trump)) && value(c, trump) > value(winning.card, trump),
    )
    const partner = sameTeam(winningSeat, v.seat)
    const last = v.trick.length === v.options.players - 1
    if (partner || !beats.length) {
      // Save promoted winners, even a low card that is now top. Avoid
      // cutting a partner with Hokom if a side discard is available.
      const sheds = legal.filter((c) => !trumpCard(c, trump) && !master(c) && !beats.includes(c))
      if (sheds.length) low = sheds.reduce((a, b) => (rank(a) <= rank(b) ? a : b))
      else if (!beats.length && master(low)) {
        // All side cards are winners. Discard a small, unprotected
        // Hokom under an unbeatable opponent before giving up an ace.
        const expendable = legal.filter((c) => !isJoker(c) && !master(c))
        if (expendable.length) low = expendable.reduce((a, b) => (rank(a) <= rank(b) ? a : b))
      }
      const cover = partner && !last && rank(winning.card) < 14 && beats.some((c) => suit(c) === led)
      return { card: low, fixed: !cover }
    }

    const cheapest = beats.reduce((a, b) => (value(a, trump) < value(b, trump) ? a : b))
    const canOpen = v.bid === 9 && sameTeam(v.maker, v.seat)
    if (v.options.jokerLead === 'bawan' && !canOpen) {
      // Spending our only plain card can strand a dead joker on lead.
      const cash = beats.filter(isJoker)
      const plain = v.hand.filter((c) => !isJoker(c))
      if (cash.length && plain.length === 1) {
        const safeBlack = last || master('JB')
        const card = cash.length === 2 ? (safeBlack ? 'JB' : 'JR') : cash[0]
        if (oneToGo && !isJoker(cheapest) && (last || (card === 'JB' && !safeBlack))) {
          return { card: cheapest, fixed: true }
        }
        return { card, fixed: card !== 'JB' || safeBlack }
      }
    }
    if (last) return { card: cheapest, fixed: true }
    return { card: beats.find((c) => suit(c) === led && master(c)) ?? cheapest }
  }

  // Lead established winners. Prefer drawing out trumps for the declaring side.
  let best = -Infinity
  let result = low
  const attack = sameTeam(v.maker, v.seat)
  for (const c of legal) {
    const s = suit(c)
    const isTrump = trumpCard(c, trump)
    if (isJoker(c) && playOf(v, c).dead) continue
    let score = master(c) ? 24 + rank(c) / 10 : -rank(c)
    if (isTrump) score += attack ? 6 : -9
    if (!isTrump && v.hand.filter((k) => suit(k) === s).length === 1) score += 2
    if (score > best) {
      best = score
      result = c
    }
  }
  return { card: result }
}

// Alpha-beta search within one sampled deal, restricted to the last two
// hands (three with four seats). Apply the same partner protection as
// the real policy so a plan never relies on a teammate burning a joker.
function endgame(v: View, world: Card[][], opening: Card) {
  const cards = world.map((hand) => hand.slice())
  const n = v.options.players
  const state: PlayContext = {
    seat: v.seat,
    hand: cards[v.seat],
    trick: v.trick.slice(),
    tricks: v.tricks.slice(),
    maker: v.maker,
    bid: v.bid,
    options: v.options,
    trump: v.trump,
  }
  const target = handTarget(v, v.seat % 2)
  function search(seat: number, taken: number, alpha: number, beta: number, first?: Card): number {
    const hand = cards[seat]
    if (!hand.length || taken >= target || taken + hand.length < target) return taken >= target ? 1 : 0
    const trick = state.trick
    state.seat = seat
    state.hand = hand
    let legal = first ? [first] : legalCards(state)
    if (!first && trick.length && legal.length > 1 && sameTeam(winner(trick, v.trump!), seat)) {
      const plain = legal.filter((c) => !isJoker(c))
      if (plain.length) legal = plain
    }
    const ours = sameTeam(seat, v.seat)
    let best = ours ? -1 : 10
    for (const card of legal) {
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
  return search(v.seat, v.won[v.seat % 2], 0, 1, opening)
}

// A second joker needs a second entry. Look for an exit before we
// take the lead with our last ordinary winner.
function shortOfExits(v: View, need: number) {
  if (v.options.jokerLead !== 'bawan' || (v.bid === 9 && sameTeam(v.maker, v.seat)) || need <= 1) return false
  const wild = v.hand.filter(isJoker).length
  return wild > 0 && (v.hand.length <= 5 || (wild === 2 && v.hand.length <= 6))
}

function plan(v: View, legal: Card[], preferred: Card, need: number, risk: boolean, runOut: boolean) {
  const exact = v.hand.length <= (v.options.players === 4 ? 3 : 2)
  const worlds = sampleHands(v, exact ? 24 : Math.min(80, Math.floor(340 / legal.length)))
  const evaluate = forecast(v, v.trump!, v.maker)
  const exposure = { dead: false }
  const trump = v.trump!
  const master = masters(v)
  const length = v.hand.filter((c) => trumpCard(c, trump)).length
  const attack = sameTeam(v.maker, v.seat)
  // Distinguish a real promotion from holding both top cards. A lower
  // card in our own sequence should not attract a separate bonus.
  const promoted = (card: Card) =>
    !trumpCard(card, trump) &&
    rank(card) < 14 &&
    master(card) &&
    !v.hand.some((other) => suit(other) === suit(card) && rank(other) > rank(card))
  const liveReply = v.trick.length > 0 && legal.some(isJoker)
  const plainWins =
    liveReply && legal.some((c) => !isJoker(c) && winner([...v.trick, playOf(v, c)], trump) === v.seat)
  let best = -Infinity
  let choice = preferred
  for (const card of legal) {
    let score = card === preferred ? 0.12 * worlds.length : 0
    if (!v.trick.length && !exact) {
      // Pull their Hokom early with length to give partner's aces a chance.
      if (attack && trumpCard(card, trump) && length >= 3) score += 0.4 * worlds.length
      if (master(card)) score += 0.24 * worlds.length
      if (promoted(card)) score += 0.5 * worlds.length
    }
    // Insist on a real gain before spending either joker.
    if (liveReply && runOut && !isJoker(card)) {
      // A winner that puts us on lead with only Hokom and a joker
      // gives us no side suit to return to a partner. Avoid that line
      // when we need every remaining win and can cash safely here.
      if (
        v.hand.every((c) => c === card || trumpCard(c, trump)) &&
        winner([...v.trick, playOf(v, card)], trump) === v.seat
      )
        score -= 0.48 * worlds.length
    }
    if (isJoker(card) && v.trick.length) {
      // Cash when we can still exit, especially with both jokers.
      // A normal winner carries a much lower price away from the end.
      const price = runOut ? 0.16 : plainWins && need > 1 ? 1.25 : risk ? -0.25 : 0.22
      score -= price * worlds.length
    }
    for (const cards of worlds) {
      if (exact) score += endgame(v, cards, card) * 5
      else {
        const taken = evaluate(cards, v.bid, card, need, exposure)
        score += (taken >= need ? 5 : 0) + taken * 0.35 - (exposure.dead ? 1.0 : 0)
      }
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
  if (v.phase === 'bid') return { type: 'bid', bid: auction(v, difficulty).bid }
  if (v.phase === 'trump') return { type: 'trump', suit: auction(v, difficulty).trump }
  let legal = v.legal.flatMap((a) => (a.type === 'play' ? [a.card] : []))
  // A joker behind a dead opening also dies. Even Easy should set a
  // live suit instead, and keep the red if both jokers are stranded.
  if (v.trick.length && !lead(v.trick, v.trump!)) {
    const live = legal.filter((c) => !isJoker(c))
    if (live.length) legal = live
  }
  if (legal.every(isJoker) && playOf(v, legal[0]).dead) {
    return { type: 'play', card: legal.includes('JB') ? 'JB' : 'JR' }
  }
  // Compare early cashing only if the team needs more wins than we
  // have ordinary cards left. A joker left over at settlement is fine.
  const team = v.seat % 2
  const need = handTarget(v, team) - v.won[team]
  const canOpen = v.bid === 9 && sameTeam(v.maker, v.seat)
  const risk = shortOfExits(v, need)
  const plain = v.hand.filter((c) => !isJoker(c))
  const runOut = risk && need > plain.length
  let compareCash = false
  if (v.trick.length && legal.some(isJoker) && legal.some((c) => !isJoker(c))) {
    const leading = winner(v.trick, v.trump!)
    const partner = sameTeam(leading, v.seat)
    const takes = (card: Card) => winner([...v.trick, playOf(v, card)], v.trump!) === v.seat
    const last = v.trick.length === v.options.players - 1
    const cheap = legal.filter((c) => !isJoker(c) && takes(c))
    const cash = plain.length === 1 && !canOpen && need > 1
    // No later lead exists when an ordinary card settles the deal.
    if (!partner && last && need === 1 && cheap.length) {
      return { type: 'play', card: cheap.reduce((a, b) => (value(a, v.trump!) < value(b, v.trump!) ? a : b)) }
    }
    compareCash = runOut && !partner && plain.length > 1
    // Even before last seat an established Hokom is a certain winner.
    const master = masters(v)
    const safe = cheap.filter((c) => last || (suit(c) === v.trump && master(c)))
    legal = legal.filter(
      (c) =>
        !isJoker(c) ||
        (!partner &&
          takes(c) &&
          (cash || compareCash || !safe.some((other) => value(other, v.trump!) < value(c, v.trump!)))),
    )
  }
  const { card: preferred, fixed } = tactic(v, legal, need === 1)
  // Even a discard can determine the next lead. Compare exits when
  // short of plain cards, including a discard behind a winning partner.
  const compareExits =
    difficulty === 'hard' &&
    legal.length > 1 &&
    v.trick.length &&
    (risk ||
      (v.hand.length <= 3 && legal.every((c) => winner([...v.trick, playOf(v, c)], v.trump!) !== v.seat)))
  if (fixed && !compareExits && !(compareCash && legal.some(isJoker)))
    return { type: 'play', card: preferred }
  if (difficulty === 'hard' || risk)
    return { type: 'play', card: plan(v, legal, preferred, need, risk, runOut) }
  if (difficulty === 'easy') {
    const random = sampler(v)
    // Keep the lesson varied without randomizing away a joker or
    // choosing a random exit while holding one.
    if (!v.hand.some(isJoker) && v.hand.length > 3 && random() < 0.55) {
      return { type: 'play', card: legal[Math.floor(random() * legal.length)] }
    }
  }
  return { type: 'play', card: preferred }
}
