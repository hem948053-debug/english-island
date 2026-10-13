import type { AppData } from '../../types/app'
import type { LearningSession } from '../../types/learning'
import type { Word } from '../../types/content'
import { addLocalDays, isLocalDate } from '../dateService'
import { buildLessonOutlines, RECOMMENDED_NEW_WORDS_PER_DAY } from '../lessonService'
import { SKILLS } from './skillEvidence'

export interface SessionRequest { type?: LearningSession['type']; lessonId?: string; unitId?: string; wordIds?: string[] }
export interface SessionPlan { courseId: string; unitId: string; lessonId?: string; type: LearningSession['type']; newWordIds: string[]; reviewWordIds: string[] }
export const MAX_REVIEW_WORDS_PER_SESSION = 8
export const MAX_LESSON_REINFORCEMENT_WORDS = 3

const seen = (data: AppData, id: string) => !!(data.wordProgress[id]?.firstSeenAt || data.wordProgress[id]?.firstLearnedAt)
const weakest = (data: AppData, id: string) => Math.min(...SKILLS.map(skill => data.wordProgress[id][skill]))
const weak = (data: AppData, id: string) => weakest(data, id) < 2.5 || data.wordProgress[id].overallMastery < 3
const errorToday = (data: AppData, id: string, date: string) => data.wordProgress[id].lastWrongAt === date
  || data.wordProgress[id].recentErrors.some(error => error.date === date)

/** Only due/weak/recent-error words enter an automatic Quick Review; strong words are not filler. */
export function quickReviewWordIds(data: AppData, date: string, words: Word[]): string[] {
  if (!isLocalDate(date)) return []
  const rank = (id: string) => {
    const progress = data.wordProgress[id]
    if (errorToday(data, id, date)) return 0
    const due = progress.nextReviewAt && progress.nextReviewAt <= date && progress.lastReviewedAt !== date
    const cutoff = addLocalDays(date, -7)
    const recentError = (progress.lastWrongAt && progress.lastWrongAt >= cutoff && progress.lastWrongAt <= date
      || progress.recentErrors.some(error => error.date >= cutoff && error.date <= date)) && weak(data, id)
    if (due && recentError) return 1
    if (due) return 2
    if (recentError) return 3
    return weak(data, id) ? 4 : 5
  }
  return words.filter(word => seen(data, word.id) && rank(word.id) < 5)
    .sort((a, b) => rank(a.id) - rank(b.id)
      || (data.wordProgress[a.id].nextReviewAt ?? date).localeCompare(data.wordProgress[b.id].nextReviewAt ?? date)
      || weakest(data, a.id) - weakest(data, b.id)
      || data.wordProgress[a.id].overallMastery - data.wordProgress[b.id].overallMastery
      || a.order - b.order || a.id.localeCompare(b.id)).map(word => word.id)
}

/** Rotate large Unit pools using completed history, rather than always returning the first eight words. */
function rotatingWords(data: AppData, words: Word[]): string[] {
  const exposure = new Map<string, number>()
  data.sessionHistory.filter(session => session.status === 'completed').forEach((session, index) => {
    for (const id of new Set([...session.newWordIds, ...session.reviewWordIds])) exposure.set(id, index)
  })
  return [...words].sort((a, b) => (exposure.get(a.id) ?? -1) - (exposure.get(b.id) ?? -1)
    || a.order - b.order || a.id.localeCompare(b.id)).map(word => word.id)
}

/** Select targets only. QuestionEngine owns exercise choice, and an active plan is never regenerated here. */
export function planSession(data: AppData, date: string, request: SessionRequest = {}): SessionPlan | null {
  if (!isLocalDate(date)) return null
  const course = data.courses.find(item => item.id === data.userProgress.activeCourseId && item.active) ?? data.courses.find(item => item.active)
  if (!course) return null
  const units = course.unitIds.flatMap(id => data.units.filter(unit => unit.id === id && unit.courseId === course.id && unit.status === 'ready'))
  if (!units.length || request.unitId && !units.some(unit => unit.id === request.unitId)) return null
  const wordMap = new Map(data.words.map(word => [word.id, word]))
  const words = units.flatMap(unit => unit.wordIds.flatMap(id => {
    const word = wordMap.get(id)
    return word?.unitId === unit.id ? [word] : []
  }))
  const learned = words.filter(word => seen(data, word.id))
  const learnedSet = new Set(learned.map(word => word.id))
  const lessons = units.flatMap(buildLessonOutlines)
  const currentLesson = lessons.find(lesson => !data.userProgress.completedLessonIds.includes(lesson.id))
  const requestedLesson = request.lessonId ? lessons.find(lesson => lesson.id === request.lessonId) : undefined
  if (request.lessonId && (!requestedLesson || requestedLesson !== currentLesson && !data.userProgress.completedLessonIds.includes(requestedLesson.id))) return null
  if (request.unitId && requestedLesson && requestedLesson.unitId !== request.unitId) return null
  const history = data.sessionHistory.filter(session => session.status === 'completed' && session.date === date)
  const latest = [...history].reverse().find(session => session.courseId === course.id)
  const reviewScope = request.unitId ? learned.filter(word => word.unitId === request.unitId) : learned
  const quick = quickReviewWordIds(data, date, reviewScope)
  const recommendReview = Math.max(history.length, data.dailyStats[date]?.sessionsCompleted ?? 0) >= 2
    || (data.dailyStats[date]?.newWordsLearned ?? 0) >= RECOMMENDED_NEW_WORDS_PER_DAY
  const type = request.type ?? (requestedLesson ? data.userProgress.completedLessonIds.includes(requestedLesson.id) ? 'practice' : 'lesson'
    : recommendReview && quick.length || !currentLesson ? 'review' : 'lesson')
  const lesson = requestedLesson ?? currentLesson
  const unit = units.find(item => item.id === (request.unitId ?? requestedLesson?.unitId
    ?? (type === 'lesson' ? lesson?.unitId : data.userProgress.activeUnitId))) ?? units[0]
  if (!unit || type === 'lesson' && (!lesson || request.unitId && lesson.unitId !== request.unitId || request.wordIds)) return null
  const selected = (ids: string[], scope = learnedSet) => [...new Set(ids)].filter(id => scope.has(id))

  if (type === 'lesson' && lesson) {
    const validIds = new Set(words.filter(word => word.unitId === lesson.unitId).map(word => word.id))
    const newWordIds = lesson.wordIds.filter(id => validIds.has(id) && !learnedSet.has(id))
    const familiar = selected(lesson.wordIds)
    const previousIds = latest ? [...latest.newWordIds, ...latest.reviewWordIds] : []
    const previousWeak = selected(previousIds).filter(id => weak(data, id) || errorToday(data, id, date))
      .sort((a, b) => Number(errorToday(data, b, date)) - Number(errorToday(data, a, date))
        || weakest(data, a) - weakest(data, b) || data.wordProgress[a].overallMastery - data.wordProgress[b].overallMastery)
    const due = quick.filter(id => !!data.wordProgress[id].nextReviewAt && data.wordProgress[id].nextReviewAt! <= date && data.wordProgress[id].lastReviewedAt !== date)
    // New lesson 1: a few due words. Continuing lessons: 2–3 previous weak words first.
    const reinforcement = selected([...(latest ? previousWeak : []), ...due]).filter(id => !familiar.includes(id) && !newWordIds.includes(id)).slice(0, MAX_LESSON_REINFORCEMENT_WORDS)
    const reviewWordIds = [...familiar, ...reinforcement].slice(0, MAX_REVIEW_WORDS_PER_SESSION)
    if (!newWordIds.length && !reviewWordIds.length) return null
    return { courseId: course.id, unitId: lesson.unitId, lessonId: lesson.id, type, newWordIds, reviewWordIds }
  }

  const unitWords = learned.filter(word => word.unitId === unit.id)
  const scope = type === 'review' ? new Set(reviewScope.map(word => word.id)) : new Set(unitWords.map(word => word.id))
  let reviewWordIds: string[]
  if (requestedLesson) reviewWordIds = selected(requestedLesson.wordIds, scope)
  else if (request.wordIds) reviewWordIds = selected(request.wordIds, scope)
  else if (type === 'review') reviewWordIds = quick
  else if (type === 'practice') reviewWordIds = rotatingWords(data, unitWords)
  else {
    const weakIds = quickReviewWordIds(data, date, unitWords).slice(0, MAX_LESSON_REINFORCEMENT_WORDS)
    reviewWordIds = [...new Set([...weakIds, ...rotatingWords(data, unitWords)])]
  }
  reviewWordIds = reviewWordIds.slice(0, MAX_REVIEW_WORDS_PER_SESSION)
  if (!reviewWordIds.length) return null
  const anchor = type === 'review' && !request.unitId && !requestedLesson ? words.find(word => word.id === reviewWordIds[0])?.unitId ?? unit.id : unit.id
  return { courseId: course.id, unitId: anchor, lessonId: requestedLesson?.id, type, newWordIds: [], reviewWordIds }
}
