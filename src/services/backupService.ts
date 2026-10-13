import { createInitialData } from '../data/demoCourse'
import type { AppData } from '../types/app'
import { isAppData } from '../utils/validation'
import { mediaService } from './mediaService'
import { storageService } from './storageService'
import { migrateStorage } from './migrationService'

interface BackupMedia { id: string; type: string; base64: string }
interface BackupDocument { backupVersion: 1; exportedAt: string; appData: AppData; media: BackupMedia[] }

const asRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const mediaIds = (data: AppData) => [...new Set(data.words.flatMap(word => [word.imageMediaId, word.audioMediaId]).filter((id): id is string => !!id))]

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('媒体文件读取失败'))
    reader.readAsDataURL(blob)
  })
}

function base64ToBlob(base64: string, type: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type })
}

export async function exportBackup(data: AppData): Promise<string> {
  if (!isAppData(data)) throw new Error('当前学习数据无法备份')
  const media: BackupMedia[] = []
  for (const id of mediaIds(data)) {
    const blob = await mediaService.get(id)
    if (!blob) throw new Error('有图片或音频文件缺失，暂时无法生成完整备份')
    media.push({ id, type: blob.type, base64: await blobToBase64(blob) })
  }
  const document: BackupDocument = { backupVersion: 1, exportedAt: new Date().toISOString(), appData: data, media }
  return JSON.stringify(document, null, 2)
}

export function parseBackup(raw: string): BackupDocument {
  let value: unknown
  try { value = JSON.parse(raw) as unknown } catch { throw new Error('备份 JSON 格式不正确') }
  if (asRecord(value)) value.appData = migrateStorage(value.appData)
  if (!asRecord(value) || value.backupVersion !== 1 || typeof value.exportedAt !== 'string'
    || !isAppData(value.appData) || !Array.isArray(value.media)
    || !value.media.every(item => asRecord(item) && typeof item.id === 'string' && typeof item.type === 'string' && typeof item.base64 === 'string')) throw new Error('备份文件结构不正确')
  const document = value as unknown as BackupDocument
  const included = new Set(document.media.map(item => item.id))
  if (!mediaIds(document.appData).every(id => included.has(id))) throw new Error('备份中缺少教材图片或音频')
  return document
}

export async function restoreBackup(document: BackupDocument): Promise<AppData> {
  if (!isAppData(document.appData)) throw new Error('备份学习数据无效')
  for (const item of document.media) await mediaService.restore(item.id, base64ToBlob(item.base64, item.type))
  storageService.save(document.appData)
  return document.appData
}

export function resetLearningProgress(data: AppData): AppData {
  const fresh = createInitialData()
  return {
    ...structuredClone(data), wordProgress: {}, activeSession: undefined, sessionHistory: [], dailyStats: {}, rewardLedger: fresh.rewardLedger,
    userProgress: { ...fresh.userProgress, activeCourseId: data.userProgress.activeCourseId, activeUnitId: data.userProgress.activeUnitId },
    petState: fresh.petState,
  }
}

export function emptyAppData(): AppData {
  const fresh = createInitialData()
  return { ...fresh, courses: [], units: [], words: [], sentencePatterns: [], wordProgress: {},
    userProgress: { coins: 0, stars: 0, completedDays: [], completedLessonIds: [], completedUnitIds: [] } }
}
