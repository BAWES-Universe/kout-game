import type { Reward } from './game/progress'
import type { View, Action } from './game/rules'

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
