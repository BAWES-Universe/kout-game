import type { Profile } from '../session'

/** IDs remain stable between Arabic and English. */
export const achievements = ['debut', 'win', 'caller', 'sweep', 'kout', 'streak', 'circle', 'veteran'] as const
export type Achievement = typeof achievements[number]

export interface Stats extends Profile {
  xp: number
  level: number
  points: number
  weekly: number
  played: number
  wins: number
  deals: number
  tricks: number
  made: number
  bids: number
  bawan: number
  kout: number
  streak: number
  best: number
  achievements: Achievement[]
}

/** Public leaderboard rows never expose a connection, identity, or contact list. */
export interface Entry extends Profile {
  level: number
  points: number
  rank: number
  me: boolean
}

export interface Career {
  player: Stats
  all: Entry[]
  weekly: Entry[]
  friends: Entry[]
  remaining: number
  active: string | null // only the caller's own unfinished challenge
}

/** Deltas for this deal, visible to the seat that earned them. */
export interface Reward {
  xp: number
  points: number
  previousLevel: number
  level: number
  achievements: Achievement[]
}

export const dailyDeals = 5
export const dailyWinPoints = 10
export const levelSize = 100

export function freshStats({ name, avatar }: Profile): Stats {
  return {
    name, avatar, xp: 0, level: 1, points: 0, weekly: 0, played: 0, wins: 0, deals: 0,
    tricks: 0, made: 0, bids: 0, bawan: 0, kout: 0, streak: 0, best: 0, achievements: [],
  }
}
