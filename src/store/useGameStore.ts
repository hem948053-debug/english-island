import { create } from 'zustand'
import type { AppData } from '../types/app'
import { storageService } from '../services/storageService'

interface GameState {
  data: AppData | null
  storageError: string | null
  persisted: boolean
  hydrate: () => void
  restoreDefaults: () => void
  updateData: (update: (data: AppData) => AppData) => void
}

export const useGameStore = create<GameState>((set, get) => ({
  data: null,
  storageError: null,
  persisted: true,
  hydrate: () => {
    const result = storageService.load()
    if (result.status === 'corrupt') {
      set({ data: null, storageError: result.message, persisted: false })
    } else {
      set({ data: result.data, storageError: null, persisted: result.persisted })
    }
  },
  restoreDefaults: () => {
    try {
      const data = storageService.reset()
      set({ data, storageError: null, persisted: true })
    } catch (error) {
      set({ storageError: error instanceof Error ? error.message : '无法写入本地存储' })
    }
  },
  updateData: (update) => {
    const current = get().data
    if (!current) return
    const next = update(current)
    storageService.save(next)
    set({ data: next, persisted: true })
  },
}))
