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
  reward?: Reward // current deal only
  reaction: { seat: number; id: number; at: number } | null // id 0..7, Unix ms
}
export interface Session {
  readonly lesson?: boolean
  dismissTips?(): void
  act(action: Action): void | Promise<void>
  react(id: number): void | Promise<void>
  close(): void
}
