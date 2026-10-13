import { createId } from '../utils/id'

const DB_NAME = 'english-island-media'
const STORE_NAME = 'files'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('当前浏览器不支持本地图片存储'))
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE_NAME) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('图片数据库无法打开'))
  })
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore, setValue: (value: T) => void, reject: (reason: unknown) => void) => void): Promise<T> {
  const db = await openDatabase()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode)
    const store = tx.objectStore(STORE_NAME)
    let value: T
    action(store, result => { value = result }, reject)
    tx.onerror = () => reject(tx.error ?? new Error('图片存储失败'))
    tx.oncomplete = () => { db.close(); resolve(value) }
  })
}

export const mediaService = {
  async save(file: File): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('请选择图片文件')
    if (file.size > 8 * 1024 * 1024) throw new Error('图片不能超过 8 MB')
    const mediaId = createId()
    await transaction<void>('readwrite', (store, setValue, reject) => {
      const request = store.put(file, mediaId)
      request.onsuccess = () => setValue()
      request.onerror = () => reject(request.error)
    })
    return mediaId
  },
  async get(mediaId: string): Promise<Blob | undefined> {
    return transaction<Blob | undefined>('readonly', (store, setValue, reject) => {
      const request = store.get(mediaId)
      request.onsuccess = () => setValue(request.result as Blob | undefined)
      request.onerror = () => reject(request.error)
    })
  },
  async remove(mediaId: string): Promise<void> {
    return transaction<void>('readwrite', (store, setValue, reject) => {
      const request = store.delete(mediaId)
      request.onsuccess = () => setValue()
      request.onerror = () => reject(request.error)
    })
  },
  async restore(mediaId: string, blob: Blob): Promise<void> {
    return transaction<void>('readwrite', (store, setValue, reject) => {
      const request = store.put(blob, mediaId)
      request.onsuccess = () => setValue()
      request.onerror = () => reject(request.error)
    })
  },
  async clear(): Promise<void> {
    return transaction<void>('readwrite', (store, setValue, reject) => {
      const request = store.clear()
      request.onsuccess = () => setValue()
      request.onerror = () => reject(request.error)
    })
  },
  async list(): Promise<string[]> {
    return transaction<string[]>('readonly', (store, setValue, reject) => {
      const request = store.getAllKeys()
      request.onsuccess = () => setValue(request.result.map(String))
      request.onerror = () => reject(request.error)
    })
  },
}
