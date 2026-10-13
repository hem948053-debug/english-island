import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Coins, RotateCcw, Sparkles, Star } from 'lucide-react'
import { useGameStore } from '../store/useGameStore'
import { localDate } from '../services/dateService'
import { prepareToday } from '../services/sessionService'
import { beginVerifiedSession } from '../services/verifiedSessionService'
import { learningRecommendation } from '../services/learningEngine/recommendationEngine'
import { emptyDailyStats, type SessionRequest } from '../services/learningPlanner'
import { buildLessonOutlines } from '../services/lessonService'
import { BottomNav } from '../components/BottomNav'
import { IslandMap } from '../components/IslandMap'
import { PetEgg, WhitePet } from '../components/rewards/PetArt'
import { RestSuggestion } from '../components/learning/RestSuggestion'
import '../island.css'

export function FoundationPage() {
  const { data, storageError, persisted, restoreDefaults, updateData } = useGameStore()
  const navigate = useNavigate()
  const [startError, setStartError] = useState('')
  const [practiceOpen, setPracticeOpen] = useState(false)
  const [starting, setStarting] = useState(false)
  const today = localDate()
  const session = data?.activeSession
  const plan = data ? prepareToday(data, today, { type: 'lesson' }) : null
  const review = data ? prepareToday(data, today, { type: 'review' }) : null
  const recommendation = data ? learningRecommendation(data, today) : undefined
  const stats = data?.dailyStats[today] ?? emptyDailyStats(today)
  const course = data?.courses.find(item => item.id === data.userProgress.activeCourseId) ?? data?.courses.find(item => item.active)
  const practiceUnits = data?.units.filter(item => item.courseId === course?.id && item.status === 'ready'
    && item.wordIds.some(id => data.wordProgress[id]?.firstSeenAt || data.wordProgress[id]?.firstLearnedAt)) ?? []
  const unit = data?.units.find(item => item.id === (session?.unitId ?? plan?.unitId ?? data?.userProgress.activeUnitId))
  const lessons = unit ? buildLessonOutlines(unit) : []
  const allLessons = course?.unitIds.flatMap(id => data?.units.filter(item => item.id === id && item.status === 'ready').flatMap(buildLessonOutlines) ?? []) ?? []
  const currentLesson = allLessons.find(item => !data?.userProgress.completedLessonIds.includes(item.id))

  async function start(request: SessionRequest = {}) {
    if (!data || starting) return
    setStarting(true); setStartError('')
    try {
      const next = await beginVerifiedSession(data, today, request)
      if (useGameStore.getState().data !== data) return
      if (!next.activeSession) { setStartError('先认识一组新词，再来练一练吧。'); return }
      updateData(() => next)
      setPracticeOpen(false); navigate('/study')
    } catch (cause) { setStartError(cause instanceof Error ? cause.message : '无法保存学习进度') }
    finally { setStarting(false) }
  }

  return <main className="island-page island-home">
    <header className="island-home-header"><div><strong>英语小岛</strong><p>{stats.sessionsCompleted ? `今天已经完成 ${stats.sessionsCompleted} 次探险` : `今天去${unit?.theme === 'animals' ? '动物王国' : unit?.title ?? '小岛'}看看吧！`}</p></div><div className="island-currency"><span><Star size={17} fill="currentColor" />{data?.userProgress.stars ?? 0}</span><span><Coins size={17} />{data?.userProgress.coins ?? 0}</span></div></header>
    {storageError ? <section className="island-panel" role="alert"><h2>学习数据出现问题</h2><p>{storageError}</p><button onClick={restoreDefaults}>恢复默认数据</button></section> : !data ? <section className="island-panel"><h2>正在打开小岛…</h2></section> : <>
      <section className="island-map-section"><IslandMap progress={lessons.filter(item => data.userProgress.completedLessonIds.includes(item.id)).length} nodes={lessons.map(lesson => ({ id: lesson.id, label: `第${lesson.order + 1}站`, status: data.userProgress.completedLessonIds.includes(lesson.id) ? 'completed' : currentLesson?.id === lesson.id ? 'current' : 'locked', onClick: () => start({ type: data.userProgress.completedLessonIds.includes(lesson.id) ? 'practice' : 'lesson', lessonId: lesson.id }) }))} /><div className="island-map-caption"><Sparkles size={18} /><div><strong>{unit?.title ?? '寻找新课程'}</strong><span>每站最多5个新词 · 点亮的小站可以再练</span></div></div></section>
      <section className="island-today"><div className="island-today-title"><BookOpen size={23} /><div><h2>今天的学习</h2><span>{recommendation?.primary?.minutes ?? '选一座岛练一练'}</span></div></div>
        <div className="island-task-grid"><span>探险 <strong>{stats.sessionsCompleted}</strong> 次</span><span>新词 <strong>{stats.newWordsLearned}</strong> 个</span><span>复习 <strong>{stats.reviewWordsCompleted}</strong> 个</span></div>
        {session ? <><p>认识 {session.newWordIds.length} 个新词 · 复习 {session.reviewWordIds.length} 个旧词</p><small>学习进度已保存，接着完成这一站吧。</small><button className="island-primary" onClick={() => start()}>继续这次探险</button></> : <>
          <small>{recommendation?.primary?.message ?? (recommendation?.needsContentReview ? '这组内容需要家长先检查，其他学过的词可以继续练习。' : '请在家长设置中准备课程。')}</small>
          {recommendation?.primary && (recommendation.restSuggested
            ? <RestSuggestion busy={starting} onContinue={() => start(recommendation.primary!.request)} />
            : <button className="island-primary" disabled={starting} onClick={() => start(recommendation.primary!.request)}>{starting ? '准备学习中…' : recommendation.primary.label}</button>)}
          {recommendation?.alternatives.filter(item => item.kind === 'continue-new' || item.kind === 'unit-review').map(item => <button className="session-secondary home-new-words" key={item.kind} disabled={starting} onClick={() => start(item.request)}>{item.label}</button>)}
          <div className="home-secondary-actions"><button disabled={!review} onClick={() => start({ type: 'review' })}><RotateCcw size={17} />快速复习</button><button disabled={!practiceUnits.length} onClick={() => setPracticeOpen(true)}><BookOpen size={17} />自由练习 / 单元复习</button></div>
        </>}
        {startError && <p className="storage-warning" role="alert">{startError}</p>}
      </section>
      <div className="island-home-companion"><div>{data.petState.egg.status === 'hatched' ? <WhitePet /> : <PetEgg progress={data.petState.egg.progress} target={data.petState.egg.target} />}<span>{data.rewardLedger.eggDates.includes(today) ? '小白今天已经获得成长能量啦' : '每天学习，伙伴慢慢成长'}</span></div><Sparkles size={19} /></div>
      {!persisted && <p className="storage-warning" role="status">当前无法保存进度，请检查浏览器设置。</p>}
      {practiceOpen && <div className="dialog-backdrop"><div className="dialog" role="dialog" aria-modal="true" aria-label="选择练习单元"><h2>想练哪一座岛？</h2><div className="session-next-actions">{practiceUnits.map(item => <div className="session-next-actions" key={item.id}><button className="session-secondary" onClick={() => start({ type: 'practice', unitId: item.id })}>自由练习 · {item.title}</button><button className="session-secondary" onClick={() => start({ type: 'unit-review', unitId: item.id })}>单元复习 · {item.title}</button></div>)}<button className="session-secondary" onClick={() => setPracticeOpen(false)}>返回</button></div></div></div>}
    </>}
    <BottomNav active="home" />
  </main>
}
