import { openDB } from 'idb'
import { initial, type Data } from './study'
import { acknowledge, applyStep, pendingSteps } from './timerJournal'

// A connection that survived a screen lock may be closed by Android. Use a
// short-lived connection per operation and retry an interrupted transaction once.
async function access(write: boolean, change?: (d: Data) => void): Promise<Data> {
  for (let attempt = 0; ; attempt++) {
    const db = await openDB('ritmo-estudos', 1, {
      upgrade(database) {
        database.createObjectStore('local')
      },
    })
    try {
      const tx = write
        ? db.transaction('local', 'readwrite', { durability: 'strict' })
        : db.transaction('local', 'readonly')
      // A failed request can reject both the request promise and tx.done.
      void tx.done.catch(() => {})
      const data: Data = (await tx.store.get('data')) ?? initial()
      const entries = pendingSteps()
      for (const { step } of entries) applyStep(data, step)
      if (tx.mode === 'readwrite') {
        change?.(data)
        await tx.store.put(data, 'data')
      }
      await tx.done
      if (write) acknowledge(entries)
      return data
    } catch (error) {
      if (
        attempt ||
        !(error instanceof DOMException) ||
        !['InvalidStateError', 'AbortError', 'TransactionInactiveError'].includes(error.name)
      )
        throw error
    } finally {
      db.close()
    }
  }
}
export function load() {
  return access(pendingSteps().length > 0)
}
export function update(change: (d: Data) => void) {
  return access(true, change)
}
