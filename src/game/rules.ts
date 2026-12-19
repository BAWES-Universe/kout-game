import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'

/** Seats are numbered counter-clockwise. Team is seat % 2. */
export type Suit = 'S' | 'H' | 'D' | 'C'
export type Card = string // rank then suit, e.g. AS, 10D. Jokers JR (red), JB (black).
export type Action =
  | { type: 'bid'; bid: number } // zero = ṭāf
  | { type: 'trump'; suit: Suit }
  | { type: 'play'; card: Card }
  | { type: 'next'; upgrade?: 3 } // server-recorded boundary in pre-Hamam matches

export interface Options {
  players: 4 | 6
  target: 31 | 51 | 71 | 101
  old: boolean
  forceDealer: boolean
  malzoom: 5 | 10
  bawan: 'first' | 'always' | 'never'
  kout: boolean
  // Only Bawan for new tables. The other values are bound to older commitments.
  jokerLead: 'bawan' | 'standard' | 'bid' | 'all' | 'ace'
  timer: number // seconds, 0 = untimed
  difficulty: 'easy' | 'normal' | 'hard'
}
export const defaults: Options = {
  players: 4, target: 101, old: false, forceDealer: true, malzoom: 5,
  bawan: 'first', kout: true, jokerLead: 'bawan', timer: 30, difficulty: 'normal',
}
export interface Play {
  seat: number
  card: Card
  dead: boolean
}
type Pair = [number, number]
export interface Result {
  round: number
  maker: number // -1 for passed-out deals
  bid: number
  trump: Suit | null
  malzoom: boolean
  won: Pair
  made: boolean
  team: number // scoring team or -1 for a passed-out deal
  points: number
  scores: Pair
}
interface Table {
  options: Options
  phase: 'bid' | 'trump' | 'play' | 'round' | 'end'
  turn: number
  round: number // starts at 1
  dealer: number
  // Derived from the commitment. Absent in v1–v3 tables and receipts.
  dealerRule?: 'trailing'
  maker: number // -1 until a bid is made
  bid: number
  bids: (number | null)[]
  malzoom: boolean
  trump: Suit | null
  trick: Play[]
  tricks: Play[][]
  won: Pair
  scores: Pair
  history: Result[]
  winner: number | null // team
  reason: 'target' | 'kout' | 'bawan' | null
  commitment: string
}
export interface Game extends Table {
  hands: Card[][]
  // Absent only on historical deals. Never project the list of seats.
  hamam?: { count: number; seats: number[] }
  seed: string
  log: Action[]
}
export interface View extends Table {
  hand: Card[]
  counts: number[]
  seat: number
  legal: Action[]
  reveal: { seed: string; log: Action[] } | null // end only
}

export const suits: Suit[] = ['S', 'H', 'D', 'C']
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

export function isJoker(card: Card): boolean {
  return card === 'JR' || card === 'JB'
}
export function suit(card: Card): Suit | null {
  return isJoker(card) ? null : card.slice(-1) as Suit
}
export function rank(card: Card): number {
  return isJoker(card) ? (card === 'JR' ? 16 : 15) : ranks.indexOf(card.slice(0, -1)) + 2
}

/** Hamam is checked once per full hand, before anyone can bid. */
export function isHamam(hand: readonly Card[]): boolean {
  return hand.length > 0 && hand.every(card => rank(card) < 11)
}

export function supportsJokerLead(value: unknown): value is Options['jokerLead'] {
  return typeof value === 'string' && ['bawan', 'standard', 'bid', 'all', 'ace'].includes(value)
}

/** Parse untrusted room settings, dropping unrelated fields and fixing key order. */
export function parseOptions(input: unknown): Options {
  if (!input || typeof input !== 'object') throw new Error('Invalid settings')
  const {
    players, target, old, forceDealer, malzoom, bawan, kout, jokerLead, timer, difficulty,
  } = input as Options
  if (
    ![4, 6].includes(players) || ![31, 51, 71, 101].includes(target)
    || typeof old !== 'boolean' || (old && players !== 4)
    || typeof forceDealer !== 'boolean' || ![5, 10].includes(malzoom)
    || !['first', 'always', 'never'].includes(bawan) || typeof kout !== 'boolean'
    || !supportsJokerLead(jokerLead)
    || !Number.isInteger(timer) || timer < 0 || timer > 300
    || !['easy', 'normal', 'hard'].includes(difficulty)
  ) throw new Error('Invalid settings')
  return { players, target, old, forceDealer, malzoom, bawan, kout, jokerLead, timer, difficulty }
}

export function deck(options: Options): Card[] {
  const cards: Card[] = []
  for (const s of suits) {
    const min = options.old ? 7 : options.players === 6 ? 2 : (s === 'H' || s === 'D') ? 7 : 6
    for (const r of ranks.slice(min - 2)) cards.push(r + s)
  }
  if (!options.old) cards.push('JR', 'JB')
  return cards
}

// The server supplies a secret 256-bit seed. Independent SHA-256 streams
// separate dealer draw, shuffle and the cut on the dealer's left. Reject the
// high tail so no remainder is overrepresented for a non-power-of-two bound.
function randomBelow(seed: string, domain: string) {
  let counter = 0
  let data: DataView = new DataView(new ArrayBuffer(0))
  let offset = 0
  return (n: number) => {
    const limit = 2 ** 32 - (2 ** 32 % n)
    for (;;) {
      if (offset === data.byteLength) {
        const digest = sha256(JSON.stringify(['kout-v1', domain, seed, counter++]))
        data = new DataView(digest.buffer, digest.byteOffset, digest.byteLength)
        offset = 0
      }
      const value = data.getUint32(offset)
      offset += 4
      if (value < limit) return value % n
    }
  }
}

function shuffle(cards: Card[], random: (n: number) => number) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = random(i + 1)
    const card = cards[i]
    cards[i] = cards[j]
    cards[j] = card
  }
}

function firstDealer(options: Options, seed: string) {
  const draw = deck(options).filter(c => !isJoker(c))
  const random = randomBelow(seed, 'dealer')
  for (;;) {
    shuffle(draw, random)
    const ranks = draw.slice(0, options.players).map(rank)
    const best = Math.max(...ranks)
    if (ranks.indexOf(best) === ranks.lastIndexOf(best)) return ranks.indexOf(best)
  }
}

/** Seat numbers increase counter-clockwise, starting on the dealer's right. */
export const firstBidder = (dealer: number, players: number) => (dealer + 1) % players

/** Read the settled score, regardless of which seat presses Next. */
export function nextDealer(table: Pick<Table, 'dealer' | 'dealerRule' | 'maker' | 'scores' | 'options'>) {
  const { dealer, dealerRule, maker, scores, options } = table
  const side = dealer % 2
  if (dealerRule === 'trailing' && (maker < 0 || scores[side] <= scores[1 - side])) return dealer
  return (dealer + 1) % options.players
}

function deal(options: Options, seed: string, dealer: number, round: number, modern: boolean) {
  const n = options.players
  const left = (dealer + n - 1) % n
  const turn = firstBidder(dealer, n)
  const seats = new Set<number>()
  let hands: Card[][]
  let count = 0
  // Attempt zero keeps the original streams. Each void gets an independent
  // shuffle AND cut, without spending a round, moving the dealer or scoring.
  for (;;) {
    const retry = count ? `/hamam/${count}` : ''
    const cards = deck(options)
    shuffle(cards, randomBelow(seed, `shuffle/${round}${retry}`))
    const cut = 1 + randomBelow(seed, `cut/${round}/${left}${retry}`)(cards.length - 1)
    hands = Array.from({ length: n }, () => [])
    for (let i = 0; i < cards.length; i++) {
      hands[(turn + i) % n].push(cards[(i + cut) % cards.length])
    }
    if (!modern) break
    let voided = false
    for (const [seat, hand] of hands.entries()) {
      if (isHamam(hand)) {
        seats.add(seat)
        voided = true
      }
    }
    if (!voided) break
    count++
  }
  return {
    ...(modern && { hamam: { count, seats: [...seats] } }),
    round, dealer, turn, hands, phase: 'bid' as const, maker: -1, bid: 0,
    bids: Array<null>(n).fill(null), malzoom: false, trump: null,
    trick: [], tricks: [], won: [0, 0] as Pair,
  }
}

const versions = ['kout-v4', 'kout-v3', 'kout-v2', 'kout-v1'] as const
type Version = typeof versions[number]

function commitmentFor(options: Options, seed: string, version: Version) {
  return bytesToHex(sha256(JSON.stringify([version, 'commit', options, seed])))
}

export function createGame(input: Options, seed: string): Game {
  // A stale client or a rematch must not opt a new room into a legacy rule.
  // replay() instead passes the original, committed options directly to start.
  const options = parseOptions(input)
  options.jokerLead = defaults.jokerLead
  return start(options, seed, 'kout-v4')
}

function start(options: Options, seed: string, version: Version): Game {
  if (typeof seed !== 'string' || !seed) throw new Error('Missing seed')
  return {
    options, seed, log: [],
    commitment: commitmentFor(options, seed, version),
    ...(version === 'kout-v4' && { dealerRule: 'trailing' as const }),
    ...deal(options, seed, firstDealer(options, seed), 1, version === 'kout-v3' || version === 'kout-v4'),
    scores: [0, 0], history: [], winner: null, reason: null,
  }
}

export type PlayContext = Pick<View, 'options' | 'bid' | 'maker' | 'trump' | 'trick' | 'tricks' | 'hand' | 'seat'>

function mayLeadJoker(ctx: PlayContext, card: Card) {
  const { options, bid, maker, trump, tricks, hand, seat } = ctx
  if (!trump || maker < 0) return false
  const callers = seat % 2 === maker % 2
  if (options.jokerLead === 'bawan') return callers && bid === 9

  // Previously committed matches retain their exact opening permissions.
  const fell = (c: Card) => tricks.some(t => t.some(p => p.card === c))
  const byBid = callers && (bid === 9 || (bid === 8 && card === 'JR'))
  switch (options.jokerLead) {
    case 'bid': return byBid
    case 'all': return deck(options).filter(c => suit(c) === trump).every(fell)
    case 'ace': return fell('A' + trump) || (seat === maker && !hand.includes('A' + trump))
    case 'standard': return byBid || ['A', 'K', 'Q', 'J'].every(r => fell(r + trump))
  }
}

export function lead(trick: Play[], trump: Suit): Suit | null {
  const first = trick.find(p => !p.dead)
  return first ? suit(first.card) ?? trump : null
}

/** Called before removing the card. A second joker after a dead lead also dies. */
export function playOf(ctx: PlayContext, card: Card): Play {
  const dead = isJoker(card) && (ctx.trick.length
    ? ctx.trick.every(p => p.dead)
    : !mayLeadJoker(ctx, card))
  return { seat: ctx.seat, card, dead }
}

export function legalCards(ctx: PlayContext): Card[] {
  const { hand, trick, trump } = ctx
  if (!trump) return []
  if (!trick.length) {
    const leads = hand.filter(c => !isJoker(c) || mayLeadJoker(ctx, c))
    return leads.length ? leads : hand.slice() // no live lead left
  }
  const led = lead(trick, trump)
  if (!led) return hand.slice()
  // Jokers can answer any suit but have no printed suit of their own.
  // Their strength as Hokom never obliges a player to spend one.
  if (!hand.some(c => suit(c) === led)) return hand.slice()
  return hand.filter(c => suit(c) === led || isJoker(c))
}

/** Seat winning a full or partial trick, or -1 before the first live card. */
export function winner(trick: Play[], trump: Suit): number {
  const led = lead(trick, trump)
  let seat = -1
  let best = 0
  for (const { card, seat: player, dead } of trick) {
    if (dead) continue
    const value = card === 'JR' ? 36
      : card === 'A' + trump ? 35
      : card === 'JB' ? 34
      : suit(card) === trump ? 20 + rank(card)
      : suit(card) === led ? rank(card) : 0
    if (value > best) {
      best = value
      seat = player
    }
  }
  return seat
}

function checkSeat(g: Game, seat: number) {
  if (!Number.isInteger(seat) || seat < 0 || seat >= g.options.players) throw new Error('Invalid seat')
}

function isForced(g: Game): boolean {
  return g.options.forceDealer && g.turn === g.dealer && !g.bid
}

function choices(g: Game, seat: number): Action[] {
  if (g.phase === 'round') return [{ type: 'next' }]
  if (seat !== g.turn) return []
  switch (g.phase) {
    case 'bid': {
      const bids: Action[] = isForced(g) ? [] : [{ type: 'bid', bid: 0 }]
      const max = g.options.old ? 8 : 9
      for (let bid = Math.max(5, g.bid + 1); bid <= max; bid++) bids.push({ type: 'bid', bid })
      return bids
    }
    case 'trump':
      return suits.map(suit => ({ type: 'trump', suit }))
    case 'play':
      return legalCards({ ...g, seat, hand: g.hands[seat] }).map(card => ({ type: 'play', card }))
    case 'end':
      return []
  }
}

/** Only the server resolves identity to seat. Never spread private state here. */
export function view(g: Game, seat: number): View {
  checkSeat(g, seat)
  const {
    options, phase, turn, round, dealer, maker, bid, bids, malzoom, trump, trick,
    tricks, won, scores, history, winner, reason, commitment,
  } = g
  return {
    options, phase, turn, round, dealer, maker, bid, bids, malzoom, trump, trick,
    tricks, won, scores, history, winner, reason, commitment,
    ...(g.dealerRule && { dealerRule: g.dealerRule }),
    hand: g.hands[seat].slice(), counts: g.hands.map(h => h.length), seat, legal: choices(g, seat),
    reveal: phase === 'end' ? { seed: g.seed, log: g.log } : null,
  }
}

/** Points credited to the calling side on success, or the other side on a break. */
export function callPoints(g: Pick<View, 'options' | 'bid' | 'malzoom'>, made: boolean): number {
  const { options, bid, malzoom } = g
  if (options.old) return made && bid === 8 ? 31 : bid
  if (made) return bid === 9 ? 36 : bid
  return malzoom && bid === 5 ? options.malzoom : bid * 2
}

export function handTarget(g: Pick<View, 'options' | 'bid' | 'maker'>, team: number): number {
  if (!g.bid || g.maker < 0) return 0
  return g.maker % 2 === team ? g.bid : (g.options.old ? 9 : 10) - g.bid
}

function victory(options: Options, result: Result): Game['reason'] {
  const { team, round, made, bid, scores } = result
  if (team < 0) return null
  const instant = options.bawan === 'always' || (options.bawan === 'first' && round === 1)
  if (instant && made && bid === 9) return 'bawan'
  if (options.kout && scores[team] >= 51 && scores[1 - team] === 0) return 'kout'
  return scores[team] >= options.target ? 'target' : null
}

function settle(g: Game): Game {
  const { options, maker, bid, round, trump, malzoom, won } = g
  const made = maker >= 0 && won[maker % 2] >= bid
  const team = maker < 0 ? -1 : made ? maker % 2 : 1 - maker % 2
  const points = callPoints(g, made)
  const scores: Pair = [...g.scores]
  if (team >= 0) scores[team] += points
  const result: Result = { round, maker, bid, trump, malzoom, won, made, team, points, scores }
  const reason = victory(options, result)
  return {
    ...g, phase: reason ? 'end' : 'round', turn: g.dealer, scores,
    history: [...g.history, result], winner: reason ? team : null, reason,
  }
}

function matches(a: Action, b: Action) {
  if (a.type !== b?.type) return false
  switch (a.type) {
    case 'bid': return b.type === 'bid' && b.bid === a.bid
    case 'trump': return b.type === 'trump' && b.suit === a.suit
    case 'play': return b.type === 'play' && b.card === a.card
    case 'next': return true
  }
}

/** Immutable transition using only a canonical, server-computed legal action. */
export function act(game: Game, seat: number, request: Action): Game {
  return applyAction(game, seat, request, false)
}

function applyAction(game: Game, seat: number, request: Action, historicalPlay: boolean, replaying = false): Game {
  checkSeat(game, seat)
  const action = choices(game, seat).find(a => matches(a, request))
  if (!action) throw new Error('Illegal action')
  const g = { ...game, log: [...game.log, action] }
  const next = (seat + 1) % g.options.players
  switch (action.type) {
    case 'next': {
      // A live pre-Hamam table enables redraws on its next deal. Only an archived
      // log can replay an unmarked pre-v3 deal. Ignore client-supplied flags.
      if (!g.hamam && (!replaying || (request.type === 'next' && request.upgrade === 3))) {
        action.upgrade = 3
      }
      const modern = !!g.hamam || action.upgrade === 3
      return { ...g, ...deal(g.options, g.seed, nextDealer(g), g.round + 1, modern) }
    }
    case 'bid': {
      g.bids = [...g.bids]
      g.bids[seat] = action.bid
      if (action.bid) {
        g.bid = action.bid
        g.maker = seat
      }
      if (seat === g.dealer) {
        if (!g.bid) return settle(g)
        return { ...g, phase: 'trump', turn: g.maker }
      }
      g.turn = next
      g.malzoom = isForced(g)
      return g
    }
    case 'trump':
      return { ...g, phase: 'play', trump: action.suit }
    case 'play': {
      const play = playOf({ ...g, seat, hand: g.hands[seat] }, action.card)
      g.hands = [...g.hands]
      g.hands[seat] = g.hands[seat].filter(c => c !== play.card)
      const trick = [...g.trick, play]
      if (trick.length < g.options.players) return { ...g, turn: next, trick }
      g.turn = winner(trick, g.trump!)
      g.won = [...g.won]
      g.won[g.turn % 2]++
      g.tricks = [...g.tricks, trick]
      g.trick = []
      // Count only a completed hand. The two thresholds sum to one more
      // than the deck permits, so both sides cannot get there together.
      const decided = g.won.some((count, team) => count >= handTarget(g, team))
      return (decided && !historicalPlay) || !g.hands[seat].length ? settle(g) : g
    }
  }
}

/** Replay older receipts without requiring a second shuffle or discarding a
 * saved game. Only a v1 commitment can contain cards after the deciding hand.
 * Live actions always use the current rule, including after a v1 reconnect. */
export function replay(
  options: Options, seed: string, log: Action[], commitment?: string,
  onDeal?: (game: Game) => void,
  steps = log.length,
): Game {
  // Preserve one action of lookahead when inspecting an old receipt. A
  // sliced log cannot distinguish a legacy continuation from a live finish.
  if (!Number.isSafeInteger(steps) || steps < 0 || steps > log.length) throw new Error('Invalid replay step')
  // Diwaniya saves predate the commitment field. Receipts bind the
  // dealing policy, including v3 Hamam and v4 trailing-team rotation.
  const parsed = parseOptions(options)
  const version = commitment === undefined ? 'kout-v1'
    : versions.find(v => commitmentFor(parsed, seed, v) === commitment)
  if (!version) throw new Error('Invalid commitment')
  let game = start(parsed, seed, version)
  for (let i = 0; i < steps; i++) {
    if (onDeal && game.bids.every(b => b === null)) onDeal(game)
    game = applyAction(game, game.turn, log[i], version === 'kout-v1' && log[i + 1]?.type === 'play', true)
  }
  return game
}

// A JSON export may reorder object keys. Array order (cards, plays, bids)
// is significant in the comparison.
function canonicalView(v: View) {
  return JSON.stringify(v, (_, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]))
    : value)
}

/** Replay every cut, bid, card and score against the originally observed hash. */
export function verify(
  final: View,
  commitment: string = final.commitment,
  checkDeal?: (opening: View) => boolean,
): boolean {
  if (final.phase !== 'end' || !final.reveal || !commitment || final.commitment !== commitment) return false
  try {
    const game = replay(final.options, final.reveal.seed, final.reveal.log, commitment, opening => {
      if (checkDeal && !checkDeal(view(opening, final.seat))) throw new Error('Invalid hand')
    })
    return canonicalView(view(game, final.seat)) === canonicalView(final)
  } catch {
    return false
  }
}
