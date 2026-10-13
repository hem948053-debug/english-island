export type UnitTheme = 'home' | 'school' | 'animals' | 'food' | 'colors' | 'forest' | 'beach' | 'travel' | 'custom'
export type WordType = 'noun' | 'animal' | 'food' | 'person' | 'school' | 'color' | 'number' | 'verb' | 'adjective' | 'other'

export interface Course {
  id: string
  title: string
  description?: string
  unitIds: string[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Unit {
  contentAcknowledgements?: string[]
  id: string
  courseId: string
  title: string
  order: number
  theme: UnitTheme
  wordIds: string[]
  sentencePatternIds: string[]
  status: 'draft' | 'ready'
  learningObjectives: string[]
}

export interface Word {
  id: string
  english: string
  chinese: string
  phonetic?: string
  example?: string
  exampleChinese?: string
  exampleSource?: 'auto' | 'manual'
  imageMediaId?: string
  audioMediaId?: string
  category?: string
  wordType?: WordType
  unitId: string
  order: number
  createdAt: string
  updatedAt: string
}

export interface SentencePattern {
  id: string
  unitId: string
  template: string
  chinese?: string
  examples: string[]
  order: number
  compatibleWordTypes: WordType[]
  difficulty: number
}
