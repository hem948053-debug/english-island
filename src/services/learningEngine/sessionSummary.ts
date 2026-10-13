import type { AppData } from '../../types/app'
import type { LearningSession } from '../../types/learning'
import type { Skill } from '../../types/progress'
import { learningStage } from './masteryEngine'
import { SKILLS } from './skillEvidence'

export const skillLabels: Record<Skill, string> = { meaning: '理解单词', listening: '听英语', spelling: '拼写单词', sentence: '理解句子' }
export function wordStars(data: AppData, wordId: string, date: string): number {
  const progress = data.wordProgress[wordId]
  if (!progress || !(progress.firstSeenAt || progress.firstLearnedAt || SKILLS.some(skill => progress[skill] > 0))) return 0
  if (learningStage(progress, date) === 'mastered') return 5
  if (progress.successfulDays.length >= 2 && progress.overallMastery >= 3.5 && SKILLS.every(skill => progress[skill] >= 2.5)) return 4
  if (progress.meaning >= 2.5 && progress.listening >= 2.5) return 3
  if (progress.meaning >= 0.45 && progress.listening >= 0.55) return 2
  return 1
}
export function sessionSkillGains(data: AppData, session: LearningSession): Record<Skill, number> {
  const gains = { meaning: 0, listening: 0, spelling: 0, sentence: 0 }
  for (const [id, baseline] of Object.entries(session.startingSkills ?? {})) for (const skill of SKILLS) {
    gains[skill] += Math.max(0, (data.wordProgress[id]?.[skill] ?? 0) - baseline[skill])
  }
  return gains
}
export function sessionSummary(data: AppData, session: LearningSession, date: string) {
  const ids = [...new Set([...session.newWordIds, ...session.reviewWordIds])]
  const weak = ids.filter(id => {
    const progress = data.wordProgress[id]
    return !progress || progress.lastWrongAt === date || SKILLS.some(skill => progress[skill] < 2.5)
      || session.answers.some(answer => !answer.correct && (answer.wordId ?? session.questionPlan.find(question => question.id === answer.questionId)?.wordId) === id)
  })
  const familiar = ids.filter(id => !weak.includes(id) && data.wordProgress[id] && ['recalling', 'producing', 'mastered'].includes(learningStage(data.wordProgress[id], date)))
  const gains = session.skillGains ?? sessionSkillGains(data, session)
  const best = [...SKILLS].sort((a, b) => gains[b] - gains[a])[0]
  return { learned: session.newWordIds, familiar, weak, improvement: gains[best] > 0 ? `${skillLabels[best]}更熟练啦！` : '认真练习一次，记忆就更牢一点。' }
}
