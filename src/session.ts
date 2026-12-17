import type { Reward } from './game/progress'
import { view, type Game, type View, type Action } from './game/rules'

export interface Profile {
  name: string
  avatar: number // 0..7
}
export interface Player extends Profile {
  bot: boolean
  connected: boolean
}
export interface Snapshot {
  view: View
  hamam?: { count: number; yours: boolean }
  players: Player[] // by seat
  deadline: number // Unix ms, 0 for no timer
  code: string | null // null for solo
  ranked?: boolean // one owner vs three server bots
  lobby?: boolean
  host?: number
  swap?: { from: number; to: number }
  reward?: Reward // current deal only
  /** Only the authenticated seat sees its own progress. */
  progress?: { level: number; xp: number; remaining: number; points: number; scoring?: boolean }
  reaction: { seat: number; id: number; at: number } | null // id 0..7, Unix ms
}
export type Seating = { type: 'sit'; seat: number } | { type: 'start' | 'decline' | 'leave' }
export interface Session {
  arrange?(action: Seating): Promise<void>
  readonly lesson?: boolean
  dismissTips?(): void
  act(action: Action): void | Promise<void>
  react(id: number): void | Promise<void>
  close(): void
}

export const HAMAM_MS = 2450

/** The verifier in an older tab fingerprints the first hand in any snapshot.
 * Send only the owner's accepted hand, unchanged when the clock starts.
 * Discarded hands stay private and no player can bid during the sweep. */
export function dealView(game: Game, seat: number, announcing: boolean): Pick<Snapshot, 'view' | 'hamam'> {
  const v = view(game, seat)
  if (!announcing || !game.hamam?.count) return { view: v }
  return {
    view: { ...v, legal: [] },
    hamam: { count: game.hamam.count, yours: game.hamam.seats.includes(seat) },
  }
}
