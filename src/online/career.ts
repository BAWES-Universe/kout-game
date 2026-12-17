import { DbConnection } from './bindings'
import type { Career } from '../game/progress'
import type { Profile } from '../session'

export const uri = import.meta.env.VITE_STDB_URI || location.origin + '/stdb'
export const database = import.meta.env.VITE_STDB_DB || 'kout-diwaniya'
const key = 'kout-identity:' + uri + '/' + database

let memory: string | undefined
let initial = Promise.resolve()

function authToken() {
  try { return localStorage.getItem(key) || memory } catch { return memory }
}

export function saveToken(token: string) {
  memory = token
  try { localStorage.setItem(key, token) } catch {}
}

export function forgetToken(token: string | undefined) {
  if (authToken() !== token) return
  memory = undefined
  try { localStorage.removeItem(key) } catch {}
}

/** A profile request racing an invite on first launch must not generate a
 * second anonymous account. Coordinate same-origin tabs when available. */
export async function withIdentity<T>(run: (token?: string) => Promise<T>): Promise<T> {
  const current = authToken()
  if (current) return run(current)
  const start = () => run(authToken())
  if (navigator.locks) return await navigator.locks.request(key, start)
  const result = initial.then(start)
  initial = result.then(() => {}, () => {})
  return result
}

/** A short-lived, authenticated connection with no table subscription. The
 * game socket remains in charge of the seat and its original deadline. */
export function fetchCareer({ name, avatar }: Profile): Promise<Career> {
  return withIdentity(token => new Promise<Career>((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('Connection timed out')), 6500)
    let done = false
    function close() {
      done = true
      clearTimeout(timer)
      connection.disconnect()
    }
    function fail(error: unknown) {
      if (done) return
      close()
      reject(error)
    }
    const connection = DbConnection.builder()
      .withUri(uri)
      .withDatabaseName(database)
      .withToken(token)
      .onConnect((db, _, identityToken) => {
        if (done) return
        saveToken(identityToken)
        db.procedures.career({ name, avatar }).then(payload => {
          if (done) return
          const career: Career = JSON.parse(payload)
          close()
          resolve(career)
        }).catch(fail)
      })
      .onConnectError((_, error) => {
        if ('status' in error && error.status === 401) forgetToken(token)
        fail(error)
      })
      .onDisconnect((_, error) => fail(error ?? new Error('Connection lost')))
      .build()
  }))
}
