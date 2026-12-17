import { dailyDeals, dailyWinPoints, freshStats, levelSize, type Achievement, type Reward, type Stats } from '../../src/game/progress'
import { defaults, winner, type Game, type Options } from '../../src/game/rules'
import type { Profile } from '../../src/session'

// This file is not part of the client bundle. Reducers derive every input from
// private state and accepted actions. Neither a reported score nor a local
// replay is accepted as proof of participation.
export const challenge: Options = { ...defaults, target: 31, timer: 0, difficulty: 'hard' }
const dayMs = 86_400_000
export const kuwaitDay = (time: number) => Math.floor((time + 3 * 3_600_000) / dayMs)
export const weekOf = (day: number) => Math.floor((day + 4) / 7) // 1970-01-01 was Thursday
const xpDeals = 20

export interface Account {
  stats: Stats
  day: number
  starts: number
  earned: number
  active: string | null
  friends: string[]
}

export function accountAt(profile: Profile, day: number, previous?: Account): Account {
  const a: Account = previous ?? {
    stats: freshStats(profile), day, starts: 0, earned: 0, active: null, friends: [],
  }
  if (a.day < day) {
    if (weekOf(a.day) !== weekOf(day)) a.stats.weekly = 0
    a.day = day
    a.starts = 0
    a.earned = 0
  }
  return a
}

// Reserve before showing the cards. Restarting an unfinished match reuses
// that same room. Expiration does not refund attempts.
export function reserve(a: Account): number | null {
  if (a.starts >= dailyDeals) return null
  a.starts++
  return weekOf(a.day)
}

export interface Participation {
  bid: boolean
  plays: number
  counted: number
}

export function qualifies(p: Participation | undefined, game: Game): boolean {
  // A broken all-tricks call can settle on the first trick. In short
  // deals every play must be manual, including that decisive card.
  if (!p?.bid || (game.phase !== 'round' && game.phase !== 'end')) return false
  const result = game.history.at(-1)
  const played = game.tricks.length
  return result?.round === game.round && result.team >= 0 && played > 0
    && result.won[0] + result.won[1] === played && p.plays >= Math.min(7, played)
}

/** Called exactly once for an eligible participant on transition to round/end. */
export function credit(
  a: Account, game: Game, seat: number, counted: number, friends: string[], reservedWeek: number | null,
): Reward {
  const deal = game.history.at(-1)!
  const stats = a.stats
  const win = deal.team === seat % 2
  const complete = game.phase === 'end' && counted * 2 >= game.round
  const xp = a.earned < xpDeals ? 10 + (win ? 5 : 0) + (complete && win ? 10 : 0) : 0
  const points = win && reservedWeek !== null ? dailyWinPoints : 0
  const reward: Reward = { xp, points, level: stats.level, previousLevel: stats.level, achievements: [] }

  stats.deals++
  stats.tricks += game.tricks.filter(trick => winner(trick, game.trump!) === seat).length
  if (seat === deal.maker) {
    stats.bids++
    if (deal.made) {
      stats.made++
      if (deal.bid === 9) stats.bawan++
    }
  }
  if (complete) {
    stats.played++
    if (win) {
      stats.wins++
      stats.streak++
      stats.best = Math.max(stats.best, stats.streak)
      if (game.reason === 'kout') stats.kout++
    } else {
      stats.streak = 0
    }
  }
  if (xp > 0) a.earned++
  stats.xp += xp
  stats.level = reward.level = 1 + Math.floor(stats.xp / levelSize)
  stats.points += points
  // Crossing Sunday cannot carry last week's attempts into this week's board.
  if (reservedWeek === weekOf(a.day)) stats.weekly += points
  a.friends = [...new Set([...friends, ...a.friends])].slice(0, 50)

  function unlock(id: Achievement, condition: boolean) {
    if (!condition || stats.achievements.includes(id)) return
    stats.achievements.push(id)
    reward.achievements.push(id)
  }
  unlock('debut', true)
  unlock('win', stats.wins > 0)
  unlock('caller', stats.made >= 10)
  unlock('sweep', stats.bawan > 0)
  unlock('kout', stats.kout > 0)
  unlock('streak', stats.best >= 3)
  unlock('circle', friends.length > 0)
  unlock('veteran', stats.deals >= 100)
  return reward
}

interface Score {
  owner: string
  points: number
}

/**
 * Keep only a bounded top list plus the exact place of the caller. No player
 * names or private records need to be fetched until the result is known.
 * Ties share places, with stable order independent of the chosen display name.
 */
export function standings(
  rows: Iterable<Score>, owner: string, mine: number, limit = 20, includeZero = false,
) {
  const top: Score[] = []
  let higher = 0
  for (const { owner: player, points } of rows) {
    if (!includeZero && !points) continue
    if (points > mine) higher++
    let pos = top.length
    while (pos > 0) {
      const prev = top[pos - 1]
      if (prev.points > points || (prev.points === points && prev.owner < player)) break
      pos--
    }
    if (pos >= limit) continue
    top.splice(pos, 0, { owner: player, points })
    if (top.length > limit) top.pop()
  }
  let rank = 0
  const ordered = top.map((row, i) => {
    if (!i || row.points !== top[i - 1].points) rank = i + 1
    return { ...row, rank }
  })
  if (mine > 0 && !ordered.some(row => row.owner === owner)) {
    ordered.push({ owner, points: mine, rank: higher + 1 })
  }
  return ordered
}
