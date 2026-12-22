import type { PendingOp } from '@/src/features/offline/types'

/**
 * Second copy of the unsent changes, in IndexedDB. localStorage is immediate to
 * read but reaches the disk seconds later: if Android kills the app right
 * after a change, only this copy has it.
 */
export type StoredOutbox = { rev: number; ops: PendingOp[] }

const DB_NAME = 'cesta-offline'
const STORE = 'outbox'

let database: Promise<IDBDatabase> | null = null
/** One after another, so an older copy never lands on top of a newer one. */
let queue: Promise<unknown> = Promise.resolve()

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch((error) => {
    database = null
    throw error
  })
  return database
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const result = queue.then(async () => {
    const db = await openDatabase()
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  })
  // Without IndexedDB the copy in localStorage still does the job.
  const safe = result.catch(() => undefined)
  queue = safe
  return safe
}

export function backUpOutbox(userId: string, outbox: StoredOutbox) {
  void run('readwrite', (store) => store.put(outbox, userId))
}

export function readOutboxBackup(userId: string) {
  return run<StoredOutbox | undefined>('readonly', (store) => store.get(userId))
}

export function deleteOutboxBackup(userId: string) {
  void run('readwrite', (store) => store.delete(userId))
}
