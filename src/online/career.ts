import { DbConnection } from './bindings'
import type { Career } from '../game/progress'
import type { Profile } from '../session'

export const uri = import.meta.env.VITE_STDB_URI || location.origin + '/stdb'
export const database = import.meta.env.VITE_STDB_DB || 'kout-diwaniya'
const key = 'kout-identity:' + uri + '/' + database

let memory: string | undefined
let initial = Promise.resolve()

function authToken() {
  try {
    return localStorage.getItem(key) || memory
  } catch {
    return memory
  }
}

export function saveToken(token: string) {
  memory = token
  try {
    localStorage.setItem(key, token)
  } catch {}
}

export function forgetToken(token: string | undefined) {
  if (authToken() !== token) return
  memory = undefined
  try {
    localStorage.removeItem(key)
  } catch {}
}

// IndexedDB serializes readwrite transactions on one store across tabs. Use
// that short critical section to re-read and choose the localStorage token.
// The store stays empty. No network request runs inside the transaction.
function elect(candidate: string): Promise<string> {
  function select() {
    const existing = authToken()
    if (existing) return existing
    saveToken(candidate)
    return candidate
  }

  return new Promise<string>((resolve, reject) => {
    const request = indexedDB.open('kout-first-use', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('lock')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction('lock', 'readwrite')
        let winner: string
        tx.objectStore('lock').get(key).onsuccess = () => {
          winner = select()
        }
        tx.onabort = () => reject(tx.error)
        tx.oncomplete = () => resolve(winner)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  }).catch(select) // Private browsing can deny storage. Keep tab memory usable.
}

/** Serialize first-use profile and room requests before either can create a
 * player. A browser without Web Locks first gets an unclaimed token, then
 * opens the actual game/profile connection with the winning identity. */
export async function withIdentity<T>(run: (token?: string) => Promise<T>): Promise<T> {
  const current = authToken()
  if (current) return run(current)
  let entered = false
  try {
    const locks = navigator.locks
    if (locks) {
      return await locks.request(key, () => {
        entered = true
        return run(authToken())
      })
    }
  } catch (error) {
    if (entered) throw error // Never retry an operation that already started.
  }
  const result = initial.then(async () => {
    const saved = authToken()
    if (saved) return run(saved)
    const candidate = await requestOnce(undefined, async (_, token) => token, 12000)
    return run(await elect(candidate))
  })
  initial = result.then(
    () => {},
    () => {},
  )
  return result
}

/** A short-lived, authenticated connection with no table subscription. The
 * game socket remains in charge of the seat and its original deadline. */
function requestOnce<T>(
  token: string | undefined,
  request: (db: DbConnection, identity: string) => Promise<T>,
  timeout = 6500,
) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('Connection timed out')), timeout)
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
        request(db, identityToken)
          .then((result) => {
            if (done) return
            close()
            resolve(result)
          })
          .catch(fail)
      })
      .onConnectError((_, error) => {
        if ('status' in error && error.status === 401) forgetToken(token)
        fail(error)
      })
      .onDisconnect((_, error) => fail(error ?? new Error('Connection lost')))
      .build()
  })
}

export function fetchCareer({ name, avatar }: Profile): Promise<Career> {
  return withIdentity((token) =>
    requestOnce(token, async (db, identityToken) => {
      saveToken(identityToken)
      return JSON.parse(await db.procedures.career({ name, avatar })) as Career
    }),
  )
}
