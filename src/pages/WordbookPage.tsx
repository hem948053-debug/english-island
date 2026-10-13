import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, ChevronLeft, Star, Volume2 } from 'lucide-react'
import { WordVisual } from '../components/learning/WordVisual'
import { BottomNav } from '../components/BottomNav'
import { playWord } from '../services/audioService'
import { localDate } from '../services/dateService'
import { useGameStore } from '../store/useGameStore'
import { wordStars } from '../services/learningEngine/sessionSummary'
import { quickReviewWordIds } from '../services/learningEngine/sessionPlanner'
import { beginVerifiedSession } from '../services/verifiedSessionService'
import '../island.css'

export function WordbookPage() {
  const data = useGameStore(state => state.data)
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'all' | 'learned' | 'review'>('all')
  const [audioError, setAudioError] = useState('')
  const [starting, setStarting] = useState(false)
  if (!data) return <main className="island-page"><p>正在打开单词本…</p></main>
  const activeCourse = data.courses.find(item => item.id === data.userProgress.activeCourseId)
  const unitIds = new Set(activeCourse?.unitIds ?? [])
  const pool = data.words.filter(word => unitIds.has(word.unitId))
  const reviewIds = new Set(quickReviewWordIds(data, localDate(), pool))
  const words = pool.filter(word => filter === 'all' ? true : filter === 'learned' ? Boolean(data.wordProgress[word.id]?.firstSeenAt || data.wordProgress[word.id]?.firstLearnedAt) : reviewIds.has(word.id))
  const learnedIds = words.filter(word => data.wordProgress[word.id]?.firstSeenAt || data.wordProgress[word.id]?.firstLearnedAt).map(word => word.id)
  async function reviewWords() {
    if (starting) return
    setStarting(true)
    try {
      const next = await beginVerifiedSession(data!, localDate(), { type: 'review', wordIds: learnedIds })
      if (useGameStore.getState().data !== data) return
      if (!next.activeSession) throw new Error('这些词暂时没有可用练习，请家长检查教材。')
      useGameStore.getState().updateData(() => next); navigate('/study')
    } catch (cause) { setAudioError(cause instanceof Error ? cause.message : '暂时无法开始复习') }
    finally { setStarting(false) }
  }
  async function speak(word: typeof words[number]) { try { setAudioError(''); await playWord(word, data!.settings) } catch (cause) { setAudioError(cause instanceof Error ? cause.message : '暂时无法播放声音') } }
  return <main className="island-page island-wordbook"><header className="island-section-header"><button onClick={() => navigate('/')} aria-label="返回首页"><ChevronLeft size={24} /></button><h1>单词本</h1></header>
    <div className="island-wordbook-banner"><BookOpen size={37} /><div><strong>收集学过的单词</strong><span>{activeCourse?.title ?? '我的课程'} · {words.length} 个单词</span></div></div>
    <div className="island-wordbook-filters" role="group" aria-label="筛选单词"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>全部</button><button className={filter === 'learned' ? 'active' : ''} onClick={() => setFilter('learned')}>学过的</button><button className={filter === 'review' ? 'active' : ''} onClick={() => setFilter('review')}>待复习</button></div>
    <button className="wordbook-review-button" disabled={!learnedIds.length || starting} onClick={reviewWords}>{starting ? '准备学习中…' : data.activeSession ? '继续这次学习' : '复习这些学过的词'}</button>
    {audioError && <p role="status" className="lesson-audio-error">{audioError}</p>}
    <div className="island-wordbook-list">{words.map(word => {
      const learned = Boolean(data.wordProgress[word.id]?.firstLearnedAt)
      const stars = wordStars(data, word.id, localDate())
      return <div className="island-wordbook-item" key={word.id}><WordVisual word={word} /><div className="island-wordbook-copy"><strong>{word.english}</strong>{data.settings.showPhonetic && word.phonetic && <small>{word.phonetic}</small>}<span>{word.chinese}</span><div className="island-mastery" aria-label={learned ? `掌握程度 ${stars} 颗星` : '还未学习'}>{Array.from({ length:5 }, (_, index) => <Star key={index} size={13} fill={index < stars ? 'currentColor' : 'none'} />)}</div></div><button className="island-wordbook-speak" aria-label={`播放 ${word.english}`} onClick={() => speak(word)}><Volume2 size={20} /></button></div>
    })}{words.length === 0 && <p className="island-empty">这里还没有单词，继续探索小岛吧。</p>}</div>
    <BottomNav active="wordbook" />
  </main>
}
