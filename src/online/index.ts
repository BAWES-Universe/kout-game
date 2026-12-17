import { DbConnection, tables } from './bindings'
import { database, forgetToken, saveToken, uri, withIdentity } from './career'
import type { State } from './bindings/types'
import type { Options } from '../game/rules'
import type { Profile, Session, Snapshot } from '../session'

interface StatusHandler {
  (status: 'connecting' | 'connected' | 'lost'): void
}

export function connect(
  code: string | null,
  options: Options,
  profile: Profile,
  onState: (snapshot: Snapshot) => void,
  onStatus: StatusHandler,
  ranked = false,
  restoring = false,
): Promise<Session> {
  const invite = code?.trim().toUpperCase() ?? ''
  // Friends share five characters. Keep existing seats and ranked resumes reachable.
  if (code !== null && !/^(?:[2-9A-HJ-NP-Z]{5}|[2-9A-HJ-NP-Z]{12})$/.test(invite)) {
    return Promise.reject(new Error('Table not found'))
  }
  onStatus('connecting')
  return withIdentity(token => new Promise<Session>((resolve, reject) => {
    let room = invite
    let revision = 0
    let ready = false
    let closed = false
    const timer = setTimeout(() => fail(new Error('Connection timed out')), 12000)

    function close() {
      closed = true
      clearTimeout(timer)
      connection.disconnect()
    }
    function fail(error: unknown) {
      if (closed) return
      close()
      onStatus('lost')
      reject(error)
    }
    function receive(row: State) {
      if (closed || (room && row.code !== room)) return
      room = row.code
      revision = row.revision
      const snapshot: Snapshot = JSON.parse(row.payload)
      if (!ready) {
        ready = true
        clearTimeout(timer)
        onStatus('connected')
        resolve({
          arrange: action => connection.reducers.move({
            action: JSON.stringify(action), revision, code: room,
          }),
          act: action => connection.reducers.move({
            action: JSON.stringify(action), revision, code: room,
          }),
          react: id => connection.reducers.react({ code: room, id }),
          close,
        })
      }
      onState(snapshot)
    }
    async function enter(db: DbConnection) {
      // Expected invite failures must commit so reconnecting cannot reset the limit.
      if (!ranked && room.length === 5 && !ready && !restoring) {
        const error = await db.procedures.join({ code: room, name: profile.name, avatar: profile.avatar })
        if (error) throw new Error(error)
        return
      }
      // On reconnect only recover our seat, including the final settled hand.
      await db.reducers.enter({
        code: room, options: ranked && !ready ? 'ranked' : (ready || restoring) ? 'resume' : JSON.stringify(options), name: profile.name, avatar: profile.avatar,
      })
    }
    const connection = DbConnection.builder()
      .withUri(uri)
      .withDatabaseName(database)
      .withToken(token)
      .withAutomaticReconnect()
      .onConnect((db, _, identityToken) => {
        if (closed) return
        saveToken(identityToken)
        // Subscribe after entry so a previous table for this identity is
        // never mistaken for the response to a new table request.
        enter(db).then(() => {
          if (closed) return
          db.db.myTable.onInsert((_, row) => receive(row))
          db.db.myTable.onUpdate((_, _old, row) => receive(row))
          db.subscriptionBuilder()
            .onError(ctx => fail(ctx.event))
            .subscribe(tables.myTable)
        }).catch(fail)
      })
      .onAutomaticReconnect(db => {
        enter(db).then(() => {
          if (!closed) onStatus('connected')
        }).catch(fail)
      })
      .onConnectError((_, error, next) => {
        if (next !== undefined && ready) return
        if ('status' in error && error.status === 401) {
          forgetToken(token)
        }
        fail(error)
      })
      .onDisconnect((_, error, next) => {
        if (closed) return
        if (!ready || next === undefined) fail(error ?? new Error('Connection lost'))
        else onStatus('lost')
      })
      .build()
  }))
}
