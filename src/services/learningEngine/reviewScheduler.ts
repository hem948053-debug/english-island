import type { AppData } from '../../types/app'
import type { Skill, WordSkillProgress } from '../../types/progress'
import { addLocalDays } from '../dateService'
import { SKILLS } from './skillEvidence'

export function reviewInterval(overallMastery: number): number {
  if (overallMastery <= 1.5) return 1
  if (overallMastery <= 2.5) return 2
  if (overallMastery <= 3.5) return 3
  if (overallMastery <= 4.2) return 7
  return 14
}

export function nextReviewDate(progress: WordSkillProgress, date: string): string {
  const weakest = Math.min(...SKILLS.map(skill => progress[skill]))
  const failedToday = progress.lastWrongAt === date || !!progress.dailySkillEvidence[date]?.failedSkills.length
  // A strong overall average must never hide an unlearned or recently failed skill.
  const interval = failedToday || weakest < 1.5 ? 1 : reviewInterval(progress.overallMastery)
  return addLocalDays(date, interval)
}

export interface ReviewCandidate { wordId: string; weakSkills: Skill[]; reason: 'same-day-error' | 'same-day-weak' | 'due'; nextReviewAt?: string }
export function reviewCandidates(data: AppData, date: string, courseId: string, mode: 'due' | 'same-day' | 'combined' = 'combined'): ReviewCandidate[] {
  const units = new Set(data.units.filter(unit => unit.courseId === courseId && unit.status === 'ready').map(unit => unit.id))
  const result: ReviewCandidate[] = []
  for (const word of data.words) {
    const progress = data.wordProgress[word.id]
    if (!units.has(word.unitId) || !progress?.firstSeenAt && !progress?.firstLearnedAt) continue
    const sameDayError = progress.lastWrongAt === date
    const sameDayWeak = (progress.lastReviewedAt === date || progress.firstSeenAt === date)
      && SKILLS.some(skill => progress[skill] < 1.5)
    const sameDay = sameDayError || sameDayWeak
    const due = !!progress.nextReviewAt && progress.nextReviewAt <= date
    if (!(mode !== 'due' && sameDay || mode !== 'same-day' && due)) continue
    const errors = progress.recentErrors.filter(item => item.date === date).map(item => item.skill)
    const weakSkills = [...new Set([...errors, ...SKILLS.filter(skill => progress[skill] < 2.5)])]
      .sort((a, b) => progress[a] - progress[b])
    result.push({ wordId: word.id, weakSkills, reason: mode !== 'due' && sameDayError ? 'same-day-error'
      : mode !== 'due' && sameDayWeak && !due ? 'same-day-weak' : 'due', nextReviewAt: progress.nextReviewAt })
  }
  return result.sort((a, b) => Number(b.reason === 'same-day-error') - Number(a.reason === 'same-day-error')
    || (a.nextReviewAt ?? date).localeCompare(b.nextReviewAt ?? date)
    || data.wordProgress[a.wordId].overallMastery - data.wordProgress[b.wordId].overallMastery
    || a.wordId.localeCompare(b.wordId))
}
