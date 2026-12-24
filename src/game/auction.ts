import { callPoints, isJoker, rank, suit, suits, type Options, type Suit, type View } from './rules'
import { forecast } from './forecast'
import { sampleHands, sampler } from './inference'

function holdings(v: View) {
  return suits
    .map((color) => {
      const cards = v.hand.filter((c) => suit(c) === color)
      const strength = cards.reduce((n, c) => n + Math.max(0, rank(c) - 10) ** 1.4, 0)
      const short = !v.options.old && v.options.players === 4 && (color === 'H' || color === 'D')
      return { color, length: cards.length, strength: 6 * cards.length + strength + Number(short) }
    })
    .sort((a, b) => b.strength - a.strength)
}

// Keep the introductory settings inexpensive and predictable for hints.
function estimate(v: View, trump: Suit, easy: boolean) {
  let tricks = v.options.players === 6 ? 2.55 : 1.78
  const trumps = v.hand.filter((c) => isJoker(c) || suit(c) === trump).length
  for (const c of v.hand) {
    if (c === 'JR') tricks += 1
    else if (c === 'JB') tricks += 0.81
    else if (suit(c) === trump) tricks += rank(c) >= 13 ? 0.7 : 0.28
    else if (rank(c) === 14) tricks += 0.68
    else if (rank(c) === 13) tricks += 0.21
  }
  const aim = tricks + Math.max(0, trumps - 3) * 0.34 + (easy ? sampler(v)() * 1.8 - 0.4 : -0.03)
  let bid = v.malzoom ? 5 : 0
  for (const a of v.legal) {
    if (a.type === 'bid' && a.bid <= aim && (v.maker % 2 !== v.seat % 2 || a.bid === v.hand.length))
      bid = a.bid
  }
  return bid
}

function toWin(v: View, side: number) {
  const target = v.options.kout && !v.scores[1 - side] ? Math.min(v.options.target, 51) : v.options.target
  return target - v.scores[side]
}

// Minimum sampled success rates, indexed by the call. Old Kout has a
// different loss price and its eight pays 31. A first-deal Bawan can
// finish the match, and bidding it unlocks both jokers on lead.
const minimum = {
  old: [0.565, 0.625, 0.55, 0.35],
  4: [0.705, 0.755, 0.68, 0.56],
  6: [0.665, 0.7, 0.625, 0.53],
}

/**
 * Re-evaluate Hokom after the auction. Use the same possible hands to
 * compare close suits and simulate Bawan with its own joker permission.
 * One more loss breaks a sweep, so its rollout can terminate immediately.
 */
export function auction(v: View, difficulty: Options['difficulty']) {
  const suits = holdings(v)
  let trump = suits[0].color
  const offer = v.phase === 'bid'
  const plain = v.hand.filter((c) => !isJoker(c))
  if (difficulty !== 'hard' && suits[0].length !== plain.length) {
    return { trump, bid: offer ? estimate(v, trump, difficulty === 'easy') : v.bid }
  }
  const max = v.options.old ? 8 : 9
  const partner = v.maker >= 0 && v.maker % 2 === v.seat % 2
  const us = toWin(v, v.seat % 2)
  const them = toWin(v, 1 - (v.seat % 2))
  if (offer && partner && callPoints(v, true) >= us) return { trump, bid: 0 }
  const worlds = sampleHands(v, offer ? 56 : 36)
  const min = offer ? Math.max(5, v.bid + 1) : v.bid
  if (!worlds.length) return { trump, bid: v.malzoom ? 5 : 0 }
  const control = v.hand.reduce((n, c) => n + Number(rank(c) >= 14), 0)
  const sweep = max === 9 && (min === 9 || control >= 2 || suits[0].length >= 5)
  // In older bid/standard rooms only red gains the lead on eight.
  const redOnEight = v.options.jokerLead === 'bid' || v.options.jokerLead === 'standard'
  const floors = minimum[v.options.old ? 'old' : v.options.players]
  const jokers = v.hand.length - plain.length
  const candidates = suits.filter((s) => s.strength >= suits[0].strength - 5).slice(0, 2)
  let bid = offer ? (v.malzoom ? 5 : 0) : v.bid
  let best = -Infinity
  for (const { color, length } of candidates) {
    const evaluate = forecast(v, color, v.seat)
    const makes = Array<number>(10).fill(0)
    for (const world of worlds) {
      if (min < 9) {
        const taken = evaluate(world, min)
        const upper = redOnEight && min < 8 ? 7 : 8
        for (let n = min; n <= taken && n <= upper; n++) makes[n]++
        if (upper === 7 && evaluate(world, 8, undefined, 8) >= 8) makes[8]++
      }
      if (sweep && evaluate(world, 9, undefined, 9) === 9) makes[9]++
    }
    for (let n = min; n <= (offer ? max : min); n++) {
      const chance = makes[n] / worlds.length
      if (!offer) {
        if (chance > best) {
          best = chance
          trump = color
        }
        continue
      }
      if (!v.legal.some((a) => a.type === 'bid' && a.bid === n)) continue
      const contract = { options: v.options, malzoom: v.malzoom, bid: n }
      const reward = callPoints(contract, true)
      const costsMatch = callPoints(contract, false) >= them
      const instant =
        n === 9 && (v.options.bawan === 'always' || (v.options.bawan === 'first' && v.round === 1))
      // If Bab gets us home, don't risk a low percentage raise. Prefer
      // pressure when an opponent is about to close out or win by Kout.
      const closes = reward >= us || instant
      const competing = v.bid > 0 && !partner
      const danger = competing && (v.bid >= them || (v.bid === 8 && max === 8))
      const risk = (costsMatch ? 0.08 : 0) - (danger ? 0.11 : 0) - (closes ? 0.045 : 0)
      // A raise transfers the lead and choice of Hokom. Support alone is
      // not sufficient to take that choice away from a partner.
      const cover = partner ? 0.105 + (length < 4 ? 0.08 : 0) : 0
      const floor = n === 9 ? (instant ? 0.32 : 0.45) : floors[n - 5]
      const forced = v.malzoom && n === 5
      const lengthBonus = jokers > 0 || control >= 2 ? Math.max(0, length + jokers - 4) : 0
      const threshold =
        floor +
        cover +
        risk +
        (v.malzoom && !forced ? 0.065 : 0) -
        (n >= 7 && n < max ? Math.min(0.13, lengthBonus * 0.05) : 0)
      if (!forced && chance < threshold) continue
      // A bid that wins the match outranks any other. Among closing
      // calls, prefer the safest. Otherwise take the highest sound bid.
      const utility = closes ? 15 + chance : n + chance
      if (utility > best) {
        best = utility
        bid = n
        trump = color
      }
    }
  }
  return { bid, trump }
}
