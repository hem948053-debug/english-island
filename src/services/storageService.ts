import { createInitialData } from '../data/demoCourse'
import type { AppData } from '../types/app'
import { migrateStorage } from './migrationService'
import { isAppData } from '../utils/validation'

export const STORAGE_KEY = 'english-island:v1'

export type LoadResult =
  | { status: 'ready'; data: AppData; persisted: boolean }
  | { status: 'corrupt'; message: string }

export interface StoragePort {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function browserStorage(): StoragePort {
  if (typeof window === 'undefined') throw new Error('本地存储不可用')
  return window.localStorage
}

export function createStorageService(storage: StoragePort = browserStorage()) {
  return {
    load(): LoadResult {
      try {
        const raw = storage.getItem(STORAGE_KEY)
        if (raw === null) {
          const data = createInitialData()
          try {
            storage.setItem(STORAGE_KEY, JSON.stringify(data))
            return { status: 'ready', data, persisted: true }
          } catch {
            return { status: 'ready', data, persisted: false }
          }
        }
        const data: unknown = migrateStorage(JSON.parse(raw) as unknown)
        if (!isAppData(data)) throw new Error('学习数据结构不完整')
        return { status: 'ready', data, persisted: true }
      } catch (error) {
        return { status: 'corrupt', message: error instanceof Error ? error.message : '学习数据无法读取' }
      }
    },
    save(data: AppData): void {
      if (!isAppData(data)) throw new Error('拒绝保存无效的学习数据')
      storage.setItem(STORAGE_KEY, JSON.stringify(data))
    },
    exportBackup(): string {
      const result = this.load()
      if (result.status !== 'ready') throw new Error('学习数据无法备份')
      return JSON.stringify(result.data, null, 2)
    },
    importBackup(raw: string): AppData {
      const candidate: unknown = migrateStorage(JSON.parse(raw) as unknown)
      if (!isAppData(candidate)) throw new Error('备份文件结构不完整')
      storage.setItem(STORAGE_KEY, JSON.stringify(candidate))
      return candidate
    },
    reset(): AppData {
      const data = createInitialData()
      storage.setItem(STORAGE_KEY, JSON.stringify(data))
      return data
    },
    clear(): void {
      storage.removeItem(STORAGE_KEY)
    },
  }
}

export const storageService = {
  load: (): LoadResult => {
    try {
      return createStorageService().load()
    } catch {
      return { status: 'ready', data: createInitialData(), persisted: false }
    }
  },
  save: (data: AppData): void => createStorageService().save(data),
  reset: (): AppData => createStorageService().reset(),
  exportBackup: (): string => createStorageService().exportBackup(),
  importBackup: (raw: string): AppData => createStorageService().importBackup(raw),
  clear: (): void => createStorageService().clear(),
}
