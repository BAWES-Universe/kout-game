import { chooseAction } from './game/bots'
import type { View } from './game/rules'

// A local bot gets the same single-seat projection as the server's bot.
self.onmessage = ({ data }: MessageEvent<{ turn: number; seat: View }>) => {
  const { turn, seat } = data
  self.postMessage({ turn, action: chooseAction(seat, seat.options.difficulty) })
}
