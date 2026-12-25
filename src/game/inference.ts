import {
  deck,
  firstBidder,
  handTarget,
  isJoker,
  lead,
  rank,
  suit,
  suits,
  winner,
  type Card,
  type Play,
  type Suit,
  type View,
} from './rules'

// Keep the decision boundary explicit. Even the random stream has no access
// to the match commitment, another player's opening cards or a later reveal.
type Evidence = Pick<
  View,
  | 'options'
  | 'seat'
  | 'hand'
  | 'counts'
  | 'round'
  | 'dealer'
  | 'dealerRule'
  | 'bids'
  | 'bid'
  | 'maker'
  | 'malzoom'
  | 'trump'
  | 'tricks'
  | 'trick'
>

export function sampler(v: Pick<Evidence, 'seat' | 'hand' | 'round' | 'tricks'>) {
  let state = v.seat + 31 * v.round + 173 * v.tricks.length + 1
  for (const card of v.hand) {
    for (const c of card) state = Math.imul(state ^ c.charCodeAt(0), 16777619)
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function readTable(v: Evidence) {
  const n = v.options.players
  const seats = v.counts.map(() => ({
    call: 0,
    spent: 0,
    voids: new Set<Suit>(),
    length: { S: 1, H: 1, D: 1, C: 1 },
    control: { S: 1, H: 1, D: 1, C: 1 },
    missed: new Map<Card, number>(),
  }))
  // An early pass is informative. Passing behind a partner or a high
  // contract says little. A forced Bab doesn't promise any strength.
  let high = 0
  let caller = -1
  for (let i = 0; i < n; i++) {
    const seat = (firstBidder(v.dealer, n) + i) % n
    const bid = v.bids[seat]
    if (bid === null) continue
    const partner = caller >= 0 && caller % 2 === seat % 2
    if (!bid) {
      seats[seat].call = partner || high >= 7 ? 0 : high === 6 ? -0.08 : high === 5 ? -0.18 : -0.42
    } else {
      const forced = seat === v.dealer && v.malzoom && bid === 5
      seats[seat].call = forced ? 0 : (0.43 + 0.32 * (bid - 5)) * (partner ? 0.82 : 1)
      high = bid
      caller = seat
    }
  }

  const trump = v.trump
  // In v4 the initial hands all survived Hamam. Older matches may
  // predate redraws. A public jack or higher satisfies this requirement.
  let needHonor = v.dealerRule === 'trailing' ? ((1 << n) - 1) ^ (1 << v.seat) : 0
  const seen = new Set(v.hand)
  const played = new Set<Card>()
  const won = [0, 0]
  const pack = deck(v.options)
  function observe(trick: Play[]) {
    if (!trump || !trick.length) return
    const led = lead(trick, trump)
    const first = trick.find((p) => !p.dead)
    const taking = winner(trick, trump)
    const prefix: Play[] = []
    for (const p of trick) {
      const before = winner(prefix, trump)
      prefix.push(p)
      const { seat, card } = p
      const r = rank(card)
      const s = suit(card)
      const read = seats[seat]
      seen.add(card)
      played.add(card)
      if (r >= 11) needHonor &= ~(1 << seat)
      // A bid describes the original holding. Exposed power explains some
      // of that bid, especially once the top Hokom and jokers come down.
      read.spent += !s ? 1 : s === trump ? (r >= 13 ? 0.88 : 0.4) : r === 14 ? 0.72 : r === 13 ? 0.25 : 0
      if (!s) {
        // Only a dead *opener* was forced. A second dead joker is optional.
        if (p === trick[0] && p.dead) for (const color of suits) read.voids.add(color)
        continue
      }
      if (first === p) {
        // Drawing Hokom suggests length. A master may head a run. A low
        // side-suit probe is more likely to be short or fishing for the ace.
        const top = topRank(s, played)
        if (s === trump) read.length[s] *= 1.32
        else if (r > top) read.control[s] *= 1.32
        else {
          read.length[s] *= 0.89
          read.control[s] *= 0.58
        }
        continue
      }
      if (led && s !== led) {
        // A plain discard proves a void only in the printed suit. Shedding
        // a side suit is weaker evidence against remaining strength in it.
        read.voids.add(led)
        if (s !== trump) {
          read.length[s] *= 0.83
          read.control[s] *= r >= 12 ? 0.49 : 0.78
        }
      }
      // Follow the price actually paid. Following low under a winner
      // suggests no cheaper spot. A last-seat overtake usually costs
      // exactly as much as necessary. Neither is a guaranteed void.
      const side = seat % 2
      const partner = before % 2 === side
      const last = prefix.length === n
      const ahead = winner(prefix, trump) === seat
      const close = won[side] + 1 === handTarget(v, side) || won[1 - side] + 1 === handTarget(v, 1 - side)
      const reply = { ...p }
      prefix[prefix.length - 1] = reply
      for (const alternative of pack) {
        if (seen.has(alternative)) continue
        const color = suit(alternative)
        if (s === led && color && color !== led) continue
        reply.card = alternative
        const beats = winner(prefix, trump) === seat
        let discount = 1
        if (!partner && !ahead && beats) {
          // The last seat gives the strongest signal. Earlier seats
          // can rationally duck for a partner still to play.
          if (close) discount = last ? 0.05 : 0.47
          else if (isJoker(alternative)) discount = last ? 0.43 : 0.91
          else discount = last ? 0.18 : 0.72
        } else if (s === color && rank(alternative) < r) {
          if (!ahead || (partner && last)) discount = 0.24
          else if (beats && last) discount = 0.18
        }
        if (discount < 1) read.missed.set(alternative, (read.missed.get(alternative) ?? 1) * discount)
      }
      prefix[prefix.length - 1] = p
    }
    if (trick.length === n) won[taking % 2]++
  }
  for (const trick of v.tricks) observe(trick)
  observe(v.trick)

  const top = {
    S: topRank('S', played),
    H: topRank('H', played),
    D: topRank('D', played),
    C: topRank('C', played),
  }
  const unseen = pack
    .filter((card) => !seen.has(card))
    .map((card) => {
      const s = suit(card)
      const r = rank(card)
      const honor = r >= 11
      const weights = seats.map((read, seat) => {
        if (seat === v.seat || !v.counts[seat] || (s && read.voids.has(s))) return 0
        const hokom = seat === v.maker && !!trump && s === trump
        const call = read.call > 0 ? Math.max(0, read.call - 0.24 * read.spent) : read.call
        const power = !s ? 1.48 : hokom ? (r >= 13 ? 1.3 : 0.75) : r === 14 ? 0.84 : r === 13 ? 0.36 : 0
        let weight = 1 + call * power
        if (hokom) weight *= 1.55
        if (s) {
          weight *= read.length[s]
          if (r === top[s]) weight *= read.control[s]
        }
        return Math.max(0.04, weight * (read.missed.get(card) ?? 1))
      })
      // One fewer eligible seat takes precedence over both rank tie-breakers.
      const priority = 3 * weights.filter(Boolean).length - Number(honor) - Number(r >= 13)
      return { card, honor, weights, priority }
    })
  return { unseen, needHonor }
}

function topRank(s: Suit, played: Set<Card>) {
  for (let r = 14; r >= 2; r--) {
    const face = r >= 11 ? 'JQKA'[r - 11] : r
    if (!played.has(face + s)) return r
  }
  return 0
}

/** Plausible remaining cards, sampled without replacement. Only a public
 * impossibility excludes a seat. Behavioral signals always leave some chance. */
export function sampleHands(v: Evidence, count: number): Card[][][] {
  const random = sampler(v)
  const { unseen, needHonor } = readTable(v)
  if (
    v.counts[v.seat] !== v.hand.length ||
    v.counts.reduce((a, b) => a + b, 0) !== unseen.length + v.hand.length
  )
    return []
  const n = v.options.players
  // Place highly constrained cards first, then honors (the most
  // informative bids). Shuffle ties to avoid privileging a suit.
  unseen.sort((a, b) => a.priority - b.priority)
  const start: number[] = []
  for (let i = 0; i < unseen.length; i++) {
    start[i] = i && unseen[i].priority === unseen[i - 1].priority ? start[i - 1] : i
  }
  const worlds: Card[][][] = []
  const slots = v.counts.slice()
  attempts: for (let attempt = 0; attempt < count * 4 && worlds.length < count; attempt++) {
    const hands = v.counts.map((size, seat) => {
      slots[seat] = size
      return seat === v.seat ? v.hand.slice() : ([] as Card[])
    })
    let need = needHonor
    for (let i = unseen.length - 1; i > 0; i--) {
      if (start[i] === i) continue
      const j = start[i] + Math.floor(random() * (i - start[i] + 1))
      const t = unseen[i]
      unseen[i] = unseen[j]
      unseen[j] = t
    }
    for (const { card, weights, honor } of unseen) {
      let total = 0
      for (let seat = 0; seat < n; seat++) {
        if (!honor && slots[seat] === 1 && need & (1 << seat)) continue
        total += weights[seat] * slots[seat]
      }
      let ticket = random() * total
      for (let seat = 0; seat < n; seat++) {
        if (!honor && slots[seat] === 1 && need & (1 << seat)) continue
        ticket -= weights[seat] * slots[seat]
        if (ticket < 0) {
          hands[seat].push(card)
          slots[seat]--
          if (honor) need &= ~(1 << seat)
          break
        }
      }
      if (ticket >= 0) continue attempts
    }
    if (!need) worlds.push(hands)
  }
  if (count > 0 && !worlds.length) {
    const possible = matchSlots(v, unseen, needHonor)
    if (possible) worlds.push(possible)
  }
  return worlds
}

// Rare late positions can strand the last constrained card on every
// random attempt. Find one legal allocation by augmenting paths, reserving
// one slot for an honor in any hand still needing one.
function matchSlots(v: Evidence, cards: ReturnType<typeof readTable>['unseen'], needHonor: number) {
  const slots = v.counts.flatMap((size, seat) =>
    seat === v.seat
      ? []
      : Array.from({ length: size }, (_, i) => ({
          seat,
          honor: i === 0 && !!(needHonor & (1 << seat)),
          card: -1,
          visited: -1,
        })),
  )
  function place(index: number, attempt: number): boolean {
    const { weights, honor } = cards[index]
    for (const slot of slots) {
      if (slot.visited === attempt || !weights[slot.seat] || (slot.honor && !honor)) continue
      slot.visited = attempt
      if (slot.card === -1 || place(slot.card, attempt)) {
        slot.card = index
        return true
      }
    }
    return false
  }
  for (let i = 0; i < cards.length; i++) if (!place(i, i)) return
  const hands = v.counts.map((_, seat) => (seat === v.seat ? v.hand.slice() : ([] as Card[])))
  for (const { seat, card } of slots) hands[seat].push(cards[card].card)
  return hands
}
