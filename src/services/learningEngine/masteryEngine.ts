import type { Question } from '../../types/learning'
import type { DailySkillEvidence, Skill, WordLearningStage, WordSkillProgress } from '../../types/progress'
import { addLocalDays, isLocalDate } from '../dateService'
import { nextReviewDate } from './reviewScheduler'
import { SKILLS, skillWeights } from './skillEvidence'

const rounded = (value: number) => Math.round(value * 10000) / 10000
const zeroSkills = (): Record<Skill, number> => ({ meaning: 0, listening: 0, spelling: 0, sentence: 0 })
export const MAX_DAILY_SKILL_GAIN = 1.5
export const MAX_DAILY_SKILL_LOSS = 1

export function createWordSkillProgress(wordId: string): WordSkillProgress {
  return { wordId, ...zeroSkills(), overallMastery: 0, mastery: 0, correctCount: 0, wrongCount: 0, successfulDays: [], recentErrors: [], stage: 'introduced', dailySkillEvidence: {}, processedEvidenceIds: [] }
}

export function overallMastery(progress: Pick<WordSkillProgress, Skill>): number {
  return rounded(progress.meaning * 0.3 + progress.listening * 0.3 + progress.spelling * 0.2 + progress.sentence * 0.2)
}

export function learningStage(progress: WordSkillProgress, date: string): WordLearningStage {
  if (progress.overallMastery >= 4 && SKILLS.every(skill => progress[skill] >= 3) && progress.successfulDays.length >= 3
    && progress.lastWrongAt !== date) return 'mastered'
  if (progress.meaning >= 3.5 && progress.listening >= 3.5) return 'producing'
  if (progress.meaning >= 2.5 && progress.listening >= 2.5) return 'recalling'
  if (progress.meaning > 0 || progress.listening > 0 || progress.spelling > 0 || progress.sentence > 0) return 'recognizing'
  return 'introduced'
}

export function introduceWord(progress: WordSkillProgress | undefined, wordId: string, date: string): WordSkillProgress {
  if (!wordId.trim() || !isLocalDate(date) || progress && progress.wordId !== wordId) throw new Error('单词接触记录无效')
  return { ...(progress ?? createWordSkillProgress(wordId)), firstSeenAt: progress?.firstSeenAt ?? date,
    firstLearnedAt: progress?.firstLearnedAt ?? date, nextReviewAt: progress?.nextReviewAt ?? addLocalDays(date, 1) }
}

export interface AnswerEvidence {
  evidenceId: string
  wordId: string
  question: Pick<Question, 'id' | 'type' | 'variant'>
  correct: boolean
  attemptNumber: number
  hintUsed: boolean
  date: string
  answeredAt: string
  responseTimeMs?: number
}

export function recordAnswer(progress: WordSkillProgress | undefined, evidence: AnswerEvidence): WordSkillProgress {
  if (!evidence.evidenceId.trim() || !evidence.wordId.trim() || !evidence.question.id.trim()
    || !Number.isInteger(evidence.attemptNumber) || evidence.attemptNumber < 1 || !isLocalDate(evidence.date)
    || !Number.isFinite(Date.parse(evidence.answeredAt))
    || evidence.responseTimeMs !== undefined && (!Number.isFinite(evidence.responseTimeMs) || evidence.responseTimeMs < 0)) throw new Error('能力证据无效')
  const current = progress ?? createWordSkillProgress(evidence.wordId)
  if (current.wordId !== evidence.wordId) throw new Error('单词与能力记录不一致')
  if (current.processedEvidenceIds.includes(evidence.evidenceId)) return current
  const next = structuredClone(current)
  const daily: DailySkillEvidence = next.dailySkillEvidence[evidence.date] ?? { gain: zeroSkills(), loss: zeroSkills(), failedSkills: [] }
  const factor = (evidence.attemptNumber > 1 ? 0.4 : 1) * (evidence.hintUsed ? 0.6 : 1)
  const weights = skillWeights(evidence.question)
  for (const skill of SKILLS) {
    if (weights[skill] === undefined) continue
    const requested = evidence.correct ? weights[skill]! * factor : evidence.attemptNumber === 1 ? -0.2 : -0.35
    const available = evidence.correct ? MAX_DAILY_SKILL_GAIN - daily.gain[skill] : MAX_DAILY_SKILL_LOSS - daily.loss[skill]
    const delta = Math.sign(requested) * Math.min(Math.abs(requested), Math.max(0, available))
    const before = next[skill]
    next[skill] = rounded(Math.min(5, Math.max(0, before + delta)))
    // Saturated scores still consume the requested budget: losses cannot reopen daily gains.
    if (evidence.correct) daily.gain[skill] = rounded(daily.gain[skill] + Math.max(0, delta))
    else {
      daily.loss[skill] = rounded(daily.loss[skill] + Math.max(0, -delta))
      if (!daily.failedSkills.includes(skill)) daily.failedSkills.push(skill)
      next.recentErrors.push({ evidenceId: evidence.evidenceId, questionId: evidence.question.id, skill, date: evidence.date,
        attemptNumber: evidence.attemptNumber, hintUsed: evidence.hintUsed, answeredAt: evidence.answeredAt })
    }
  }
  next.dailySkillEvidence[evidence.date] = daily
  next.processedEvidenceIds.push(evidence.evidenceId)
  next.firstSeenAt ??= evidence.date
  next.firstLearnedAt ??= evidence.date
  next.lastReviewedAt = evidence.date
  if (evidence.correct) next.correctCount++
  else { next.wrongCount++; next.lastWrongAt = evidence.date; next.successfulDays = next.successfulDays.filter(date => date !== evidence.date) }
  if (evidence.correct && evidence.attemptNumber === 1 && !evidence.hintUsed && daily.failedSkills.length === 0 && !next.successfulDays.includes(evidence.date)) {
    next.successfulDays.push(evidence.date); next.successfulDays.sort()
  }
  next.recentErrors = next.recentErrors.slice(-30)
  next.overallMastery = overallMastery(next)
  next.stage = learningStage(next, evidence.date)
  // This alias keeps the current wordbook working until Phase 10; it cannot award five stars in one day.
  const cap = next.successfulDays.length < 2 ? 3.99 : 4.99
  next.mastery = next.stage === 'mastered' ? 5 : Math.min(cap, next.overallMastery)
  next.nextReviewAt = nextReviewDate(next, evidence.date)
  return next
}
