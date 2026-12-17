import { DbConnection, tables } from './bindings'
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
): Promise<Session> {
  const invite = code?.trim().toUpperCase() ?? ''
  if (code !== null && !/^[2-9A-HJ-NP-Z]{12}$/.test(invite)) {
    return Promise.reject(new Error('Table not found'))
  }
  const uri = import.meta.env.VITE_STDB_URI || location.origin + '/stdb'
  const database = import.meta.env.VITE_STDB_DB || 'kout-diwaniya'
  const key = 'kout-identity:' + uri + '/' + database
  let token: string | undefined
  try { token = localStorage.getItem(key) || undefined } catch {}
  onStatus('connecting')
  return new Promise((resolve, reject) => {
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
          act: action => connection.reducers.move({
            action: JSON.stringify(action), revision, code: room,
          }),
          react: id => connection.reducers.react({ code: room, id }),
          close,
        })
      }
      onState(snapshot)
    }
    const enter = (db: DbConnection) => db.reducers.enter({
      code: room, options: JSON.stringify(options), name: profile.name, avatar: profile.avatar,
    })
    const connection = DbConnection.builder()
      .withUri(uri)
      .withDatabaseName(database)
      .withToken(token)
      .withAutomaticReconnect()
      .onConnect((db, _, identityToken) => {
        try { localStorage.setItem(key, identityToken) } catch {}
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
          try { localStorage.removeItem(key) } catch {}
        }
        fail(error)
      })
      .onDisconnect((_, error, next) => {
        if (closed) return
        if (!ready || next === undefined) fail(error ?? new Error('Connection lost'))
        else onStatus('lost')
      })
      .build()
  })
}
