import { openDB } from 'idb'
import { initial, type Data } from './study'
const db = () =>
  openDB('ritmo-estudos', 1, {
    upgrade(database) {
      database.createObjectStore('local')
    },
  })
let connection: ReturnType<typeof db> | undefined
const connect = () => (connection ??= db())

export async function load(): Promise<Data> {
  const store = await connect()
  return (await store.get('local', 'data')) ?? initial()
}

export async function update(change: (data: Data) => void): Promise<Data> {
  const store = await connect()
  const tx = store.transaction('local', 'readwrite', { durability: 'strict' })
  const data: Data = (await tx.store.get('data')) ?? initial()
  change(data)
  await Promise.all([tx.store.put(data, 'data'), tx.done])
  return data
}
