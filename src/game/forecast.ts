import {
  deck,
  defaults,
  isJoker,
  lead,
  playOf,
  rank,
  suit,
  suits,
  winner,
  type Card,
  type PlayContext,
  type Suit,
  type View,
} from './rules'

// A compact evaluator for *hypothetical* plays. Zero is Hokom. Each suit's
// bit mask keeps the ranks still in play, including cards in our own hand.
// The ordering in Hokom is ... K, black, ace, red. Jokers have no printed
// suit for following. Real moves always come from the engine's legal list.
interface Face {
  card: Card
  color: number
  power: number
  wild: boolean
  bit: number
  cost: number
}

function faces(trump: Suit) {
  const table: Record<Card, Face> = {}
  for (const card of deck({ ...defaults, players: 6 })) {
    const s = suit(card)
    const color = !s || s === trump ? 0 : suits.indexOf(s) + 1
    const power = card === 'JR' ? 16 : card === 'JB' ? 14 : card === 'A' + trump ? 15 : rank(card)
    table[card] = { card, color, power, wild: isJoker(card), bit: 1 << power, cost: power + (color ? 0 : 20) }
  }
  return table
}
const lookup = { S: faces('S'), C: faces('C'), H: faces('H'), D: faces('D') }

// Pick a lead using only the acting seat's cards and public outstanding
// ranks. Draw Hokom with length, run promoted masters and open short suits.
function open(hand: Face[], live: number[], attack: boolean, canOpen: number) {
  let best = -Infinity,
    pick = 0
  let trumps = 0,
    own = 0
  for (const card of hand)
    if (!card.color) {
      trumps++
      own |= card.bit
    }
  for (let i = 0; i < hand.length; i++) {
    const { color, power, bit, wild } = hand[i]
    if (wild && !(canOpen & bit) && hand.length > 1) {
      if (best === -Infinity && power < hand[pick].power) pick = i
      continue
    }
    // A held joker is no obstacle to running the ace beneath it.
    const master = (color ? live[color] : live[0] & ~own) < 2 * bit
    let score = master ? 28 + power * 0.1 : -power * 0.25
    if (!color) {
      const draw = attack && !!(live[0] & ~own)
      score += draw ? (master ? 7 : trumps >= 3 ? 5 : 0) : -10
      if (attack && live[0] === own && master) score += 3
    } else if (!master && !attack) {
      let length = 0
      for (const other of hand) if (other.color === color) length++
      if (length === 1 && trumps) score += 4
    }
    if (score > best) {
      best = score
      pick = i
    }
  }
  return pick
}

function reply(hand: Face[], live: number[], led: number, high: number, partner: boolean, last: boolean) {
  let follow = false,
    plain = 0
  for (const c of hand)
    if (!c.wild) {
      plain++
      if (c.color === led) follow = true
    }
  let low = -1,
    cheap = -1,
    top = -1,
    joker = -1
  for (let i = 0; i < hand.length; i++) {
    const c = hand[i]
    if (c.wild && plain) {
      if (!partner && c.cost > high && (joker < 0 || c.cost < hand[joker].cost)) joker = i
      continue
    }
    if (follow && c.color !== led) continue
    if (low < 0 || c.cost < hand[low].cost) low = i
    if ((c.color === 0 || c.color === led) && c.cost > high) {
      if (cheap < 0 || c.cost < hand[cheap].cost) cheap = i
      if (live[c.color] < 2 * c.bit) top = i
    }
  }
  if (partner) return low
  if (joker >= 0 && (cheap < 0 || plain === 1)) return joker
  if (cheap < 0) return low
  return !last && follow && top >= 0 ? top : cheap
}

/**
 * Compile a sampled deal once for every candidate. Each rollout reuses
 * scratch arrays and resets them from the same world. No search policy
 * receives another seat's cards. A live Bawan lead calls for Hokom.
 */
export function forecast(v: Pick<View, 'trick' | 'tricks' | 'options' | 'seat'>, trump: Suit, maker: number) {
  const face = lookup[trump]
  const led = lead(v.trick, trump)
  const first = led === null ? -1 : led === trump ? 0 : suits.indexOf(led) + 1
  const taking = winner(v.trick, trump)
  const winning = v.trick.find((p) => p.seat === taking)
  const initialHigh = winning ? face[winning.card].cost : 0
  const side = v.seat % 2
  const hands: Face[][] = []
  const live = [0, 0, 0, 0, 0]
  const both = face.JR.bit | face.JB.bit
  return (world: Card[][], bid: number, candidate?: Card, need?: number, exposure?: { dead: boolean }) => {
    if (exposure) exposure.dead = false
    const n = world.length
    // Only resumed tables need the old permission checks. Carry simulated
    // history separately so a later lead sees exactly the cards that fell.
    const legacy: PlayContext | undefined =
      v.options.jokerLead === 'bawan'
        ? undefined
        : {
            options: v.options,
            maker,
            bid,
            trump,
            seat: v.seat,
            hand: [],
            tricks: v.tricks.slice(),
            trick: v.trick.slice(),
          }
    live.fill(0)
    for (let i = 0; i < n; i++) {
      const cards = (hands[i] ??= [])
      cards.length = world[i].length
      for (let j = 0; j < cards.length; j++) {
        const c = (cards[j] = face[world[i][j]])
        live[c.color] |= c.bit
      }
    }
    let count = v.trick.length,
      seat = v.seat,
      color = first,
      best = taking,
      high = initialHigh
    let remaining = world[seat].length,
      wins = 0
    let forced = candidate ? world[seat].indexOf(candidate) : -1
    while (remaining) {
      const hand = hands[seat]
      const attack = seat % 2 === maker % 2
      let canOpen = !count && bid === 9 && attack ? both : 0
      if (legacy && !count && hand.some((c) => c.wild)) {
        legacy.seat = seat
        legacy.hand = hand.map((c) => c.card)
        canOpen = 0
        for (const c of hand) {
          if (c.wild && !playOf(legacy, c.card).dead) canOpen |= c.bit
        }
      }
      const index =
        forced >= 0
          ? forced
          : hand.length === 1
            ? 0
            : color < 0
              ? open(hand, live, attack, canOpen)
              : reply(hand, live, color, high, best % 2 === seat % 2, count + 1 === n)
      forced = -1
      const card = hand[index]
      hand[index] = hand[hand.length - 1]
      hand.pop()
      live[card.color] ^= card.bit
      if (color < 0 && (!card.wild || canOpen & card.bit)) color = card.color
      // Count only an actual dead opening on our side before settlement.
      // A joker still held after closing the deal has no cost.
      if (exposure && !count && color < 0 && seat % 2 === side) exposure.dead = true
      if (legacy) legacy.trick.push({ seat, card: card.card, dead: color < 0 })
      if (color >= 0 && (!card.color || color === card.color) && card.cost > high) {
        high = card.cost
        best = seat
      }
      if (++count === n) {
        if (legacy) {
          legacy.tricks.push(legacy.trick)
          legacy.trick = []
        }
        if (best % 2 === side) wins++
        remaining--
        if (need && (wins >= need || wins + remaining < need)) break
        seat = best
        high = count = 0
        color = best = -1
      } else seat = (seat + 1) % n
    }
    return wins
  }
}
