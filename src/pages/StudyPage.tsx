import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Coins, Gift, Sparkles, Star } from 'lucide-react'
import { useGameStore } from '../store/useGameStore'
import { cancelSpeech, playText, playWord, playWordThenSentence } from '../services/audioService'
import { resolveSentence } from '../services/learningEngine/sentenceEngine'
import { canSubmitQuestionAnswer } from '../services/questionService'
import { feedbackSentence } from '../services/learningEngine/retryEngine'
import { advanceLearn, claimReward, continueQuestion, hatchPet, markFeedbackAutoPlayed, markQuestionAutoPlayed, markWordAutoPlayed, retryQuestion, sessionReward, submitQuestionAnswer } from '../services/sessionService'
import { beginVerifiedSession } from '../services/verifiedSessionService'
import { learningRecommendation } from '../services/learningEngine/recommendationEngine'
import { sessionSummary } from '../services/learningEngine/sessionSummary'
import type { SessionRequest } from '../services/learningEngine/sessionPlanner'
import { localDate } from '../services/dateService'
import { LessonLayout } from '../components/learning/LessonLayout'
import { WordCard } from '../components/learning/WordCard'
import { AnswerCard } from '../components/learning/AnswerCard'
import { FeedbackPanel } from '../components/learning/FeedbackPanel'
import { WordVisual } from '../components/learning/WordVisual'
import { RestSuggestion } from '../components/learning/RestSuggestion'
import { PetEgg, WhitePet } from '../components/rewards/PetArt'
import '../lesson.css'

export function StudyPage() {
  const data = useGameStore(state => state.data)
  const updateData = useGameStore(state => state.updateData)
  const navigate = useNavigate()
  const [exitOpen, setExitOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [audioError, setAudioError] = useState('')
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [adventureTransition, setAdventureTransition] = useState(false)
  const transitionTimer = useRef<number | null>(null)
  const session = data?.activeSession ?? data?.sessionHistory.at(-1)
  const wordId = session?.stage === 'learn' ? session.newWordIds[session.learnIndex ?? 0] : undefined
  const question = session?.questionPlan[session.currentQuestionIndex]
  const questionId = question?.id
  const audioQuestionId = question && (['listen-image', 'listen-word'].includes(question.type) || question.type === 'sentence' && question.variant === 'listen' || question.type === 'adventure' && question.variant === 'visual') ? question.id : undefined
  const correctFeedbackId = session?.questionFeedback === 'correct' ? questionId : undefined
  const sessionId = session?.id

  useEffect(() => { setSelected(null); setAudioError('') }, [questionId, sessionId])
  useEffect(() => () => cancelSpeech(), [wordId, questionId, sessionId])
  useEffect(() => () => { if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current) }, [])

  useEffect(() => {
    if (!wordId || !sessionId) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const state = useGameStore.getState()
      const current = state.data
      const active = current?.activeSession
      if (cancelled || !current || active?.id !== sessionId || active.stage !== 'learn'
        || active.newWordIds[active.learnIndex ?? 0] !== wordId || active.autoPlayedWordIds?.includes(wordId)) return
      const word = current.words.find(item => item.id === wordId)
      if (!word) return
      try { state.updateData(value => markWordAutoPlayed(value, wordId)) } catch { return }
      try {
        await playWordThenSentence(word, resolveSentence(current, word).english, current.settings, () => !cancelled)
      } catch { /* Automatic playback may be blocked by the browser. */ }
    }, 0)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [wordId, sessionId])

  useEffect(() => {
    if (!audioQuestionId || !sessionId) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const state = useGameStore.getState()
      const current = state.data
      const active = current?.activeSession
      if (cancelled || !current || active?.id !== sessionId
        || active.questionPlan[active.currentQuestionIndex]?.id !== audioQuestionId
        || active.autoPlayedQuestionIds?.includes(audioQuestionId)) return
      const target = current.words.find(item => item.id === active.questionPlan[active.currentQuestionIndex].wordId)
      if (!target) return
      try { state.updateData(value => markQuestionAutoPlayed(value, audioQuestionId)) } catch { return }
      try {
        const prompt = active.questionPlan[active.currentQuestionIndex]
        if (prompt.type === 'sentence' && prompt.variant === 'listen' && prompt.audioText) await playText(prompt.audioText, current.settings)
        else await playWord(target, current.settings)
      } catch { /* Manual playback remains available. */ }
    }, 0)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [audioQuestionId, sessionId])

  useEffect(() => {
    if (!correctFeedbackId || !sessionId) return
    const timer = window.setTimeout(() => {
      const state = useGameStore.getState()
      const current = state.data
      const active = current?.activeSession
      if (!current || active?.id !== sessionId || active.questionFeedback !== 'correct'
        || active.questionPlan[active.currentQuestionIndex]?.id !== correctFeedbackId
        || active.autoPlayedFeedbackIds?.includes(correctFeedbackId)) return
      const target = current.words.find(item => item.id === active.questionPlan[active.currentQuestionIndex].wordId)
      if (!target) return
      try {
        state.updateData(value => markFeedbackAutoPlayed(value, correctFeedbackId))
        const prompt = active.questionPlan[active.currentQuestionIndex]
        void (prompt.variant === 'order' && prompt.audioText ? playText(prompt.audioText, current.settings) : playWord(target, current.settings)).catch(() => {})
      }
      catch { /* Manual playback remains available. */ }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [correctFeedbackId, sessionId])

  if (!data || !session) return <main className="lesson-layout"><div className="lesson-main"><p>还没有开始今天的探险。</p><Link to="/">回到首页</Link></div></main>

  const unit = data.units.find(item => item.id === session.unitId)
  const word = data.words.find(item => item.id === wordId)
  const target = data.words.find(item => item.id === question?.wordId)
  const resolved = word ? resolveSentence(data, word) : undefined
  const sentence = resolved?.english ?? ''
  const sentenceChinese = resolved?.chinese ?? ''
  const targetSentence = target ? resolveSentence(data, target).english : ''
  const teachingSentence = question ? feedbackSentence(question, targetSentence) : targetSentence

  async function speakWord(targetWord = word, slow = false) {
    if (!targetWord) return
    setAudioError('')
    try { if (slow) await playText(targetWord.english, data!.settings, 0.68); else await playWord(targetWord, data!.settings) }
    catch { setAudioError('暂时无法播放声音，请稍后再试。') }
  }

  async function speakSentence(slow = false, text = sentence) {
    if (!text) return
    setAudioError('')
    try { await playText(text, data!.settings, slow ? 0.68 : data!.settings.ttsRate) }
    catch { setAudioError('暂时无法播放声音，请稍后再试。') }
  }

  async function speakQuestion(slow = false) {
    if (question?.type === 'sentence' && ['listen', 'order'].includes(question.variant ?? '')) await speakSentence(slow, question.audioText ?? targetSentence)
    else await speakWord(target, slow)
  }

  function advance() {
    cancelSpeech()
    try { updateData(advanceLearn); setError(''); setAudioError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '保存进度失败') }
  }

  function checkAnswer() {
    if (!selected) return
    try { updateData(current => submitQuestionAnswer(current, selected).data); setError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '保存答案失败') }
  }

  function continueAfterFeedback() {
    cancelSpeech()
    if (question?.type === 'adventure' && session?.questionFeedback !== 'retry') {
      setAdventureTransition(true)
      transitionTimer.current = window.setTimeout(() => {
        try { updateData(continueQuestion); setSelected(null); setAudioError(''); setError('') }
        catch (cause) { setError(cause instanceof Error ? cause.message : '保存进度失败') }
        finally { setAdventureTransition(false); transitionTimer.current = null }
      }, 850)
      return
    }
    try {
      updateData(session!.questionFeedback === 'retry' ? retryQuestion : continueQuestion)
      setSelected(null)
      setAudioError('')
      setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : '保存进度失败') }
  }

  function claim() {
    try { updateData(current => claimReward(current)); setError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '领取失败') }
  }

  function hatch() {
    try { updateData(hatchPet); setError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '孵化失败') }
  }

  async function nextSession(request: SessionRequest) {
    if (starting) return
    setStarting(true)
    cancelSpeech()
    try {
      const next = await beginVerifiedSession(data!, localDate(), request)
      if (useGameStore.getState().data !== data) return
      if (!next.activeSession) throw new Error('暂时没有适合的练习，回小岛看看吧。')
      updateData(() => next)
      setError(''); setSelected(null)
    } catch (cause) { setError(cause instanceof Error ? cause.message : '无法开始下一节课') }
    finally { setStarting(false) }
  }
  const reward = sessionReward(data, session)
  const learnedIds = [...session.newWordIds, ...session.reviewWordIds]
  const recommendation = learningRecommendation(data, localDate())
  const summary = sessionSummary(data, session, localDate())
  const names = (ids: string[]) => ids.map(id => data.words.find(word => word.id === id)?.english).filter(Boolean).join('、')
  const summaryContent = <section className="learning-summary" aria-label="本节学习收获"><h3>这次的学习收获</h3>{summary.learned.length > 0 && <p><strong>今天认识了</strong><span>{names(summary.learned)}</span></p>}{summary.familiar.length > 0 && <p><strong>已经比较熟</strong><span>{names(summary.familiar)}</span></p>}{summary.weak.length > 0 && <p><strong>还需要再见几次</strong><span>{names(summary.weak)}</span></p>}<div>{summary.improvement}</div></section>

  const exitDialog = exitOpen && <div className="lesson-dialog-backdrop"><div className="lesson-dialog" role="dialog" aria-modal="true" aria-label="离开课程"><h2>先休息一下？</h2><p>学习进度已经保存，回来可以接着做。</p><div><button onClick={() => setExitOpen(false)}>继续学习</button><button onClick={() => { cancelSpeech(); navigate('/') }}>回到首页</button></div></div></div>

  if (session.stage === 'learn' && word) return <>
    <LessonLayout unitTitle={unit?.title ?? '英语小岛'} current={(session.learnIndex ?? 0) + 1} total={session.newWordIds.length} onExit={() => setExitOpen(true)}
      footer={<button className="lesson-action" onClick={advance}>{(session.learnIndex ?? 0) + 1 >= session.newWordIds.length ? '开始练习' : '下一个单词'}</button>}>
      <WordCard word={word} sentence={sentence} sentenceChinese={sentenceChinese} showPhonetic={data.settings.showPhonetic}
        onWordAudio={() => speakWord(word)} onSentenceAudio={() => speakSentence()} onSlowAudio={() => speakSentence(true)} />
      {audioError && <p className="lesson-audio-error" role="status">{audioError}</p>}
      {error && <p className="lesson-error" role="alert">{error}</p>}
    </LessonLayout>{exitDialog}
  </>

  if (question && !['reward', 'hatch', 'completed'].includes(session.stage)) return <>
    <LessonLayout unitTitle={unit?.title ?? '英语小岛'} current={session.currentQuestionIndex + 1} total={session.questionPlan.length} onExit={() => setExitOpen(true)}
      footer={session.questionFeedback
        ? <FeedbackPanel feedback={session.questionFeedback} questionType={question.type} questionVariant={question.variant} english={target?.english ?? ''} chinese={target?.chinese ?? ''} sentence={teachingSentence}
            onContinue={continueAfterFeedback} onWordAudio={() => speakWord(target)} onSentenceAudio={() => speakSentence(false, teachingSentence)}
            onRetryAudio={() => speakQuestion()} onSlowRetryAudio={() => speakQuestion(true)} />
        : <button className="lesson-action" disabled={!canSubmitQuestionAnswer(question, selected)} onClick={checkAnswer}>检查</button>}>
      {question.type === 'adventure' && <div className="lesson-adventure-trail" aria-label="探险进度"><span>探险</span>{session.questionPlan.filter(item => item.type === 'adventure').map((item, index) => <i key={item.id} className={index <= session.questionPlan.slice(0, session.currentQuestionIndex).filter(item => item.type === 'adventure').length ? 'done' : ''} />)}<Gift size={19} /></div>}
      {target && target.unitId !== session.unitId && <p className="previous-unit-label">以前学过 · {data.units.find(item => item.id === target.unitId)?.title}</p>}
      <AnswerCard question={question} words={data.words} selected={session.questionFeedback ? session.selectedAnswer ?? selected : selected} feedback={session.questionFeedback} onSelect={setSelected}
        onAudio={() => speakQuestion()} onSlowAudio={() => speakQuestion(true)} />
      {audioError && <p className="lesson-audio-error" role="status">{audioError}</p>}
      {error && <p className="lesson-error" role="alert">{error}</p>}
    </LessonLayout>{adventureTransition && <div className="adventure-transition" role="status"><div><Sparkles size={42} /><strong>又前进了一步！</strong><span>宝藏就在前面</span></div></div>}{exitDialog}
  </>

  return <main className="study-shell">
    <header className="study-header"><button className="back-button" aria-label="返回" onClick={() => navigate('/')}>‹</button><span className="study-unit-name">{unit?.title ?? '英语小岛'}</span></header>
    {session.stage === 'reward' && <div className="reward-screen reward-finale"><div className="reward-map"><div className="reward-map-path" /><div className="reward-map-house" /><Gift size={78} strokeWidth={1.8} />{data.petState.egg.status === 'hatched' ? <WhitePet /> : <PetEgg progress={data.petState.egg.progress} target={data.petState.egg.target} />}</div><h2>找到宝藏啦！</h2><p>{session.newWordIds.length ? `这节课认识了 ${session.newWordIds.length} 个新单词` : `这节课巩固了 ${session.reviewWordIds.length} 个单词`}</p><div className="reward-learned">{learnedIds.map(id => data.words.find(item => item.id === id)).filter(item => !!item).map(item => <div key={item.id}><WordVisual word={item} /><strong>{item.english}</strong><span>{item.chinese}</span></div>)}</div>{summaryContent}<div className="reward-grid"><span><Star /><strong>+{reward.stars} 星星</strong></span><span><Coins /><strong>+{reward.coins} 金币</strong></span><span><PetEgg progress={data.petState.egg.progress} target={data.petState.egg.target} /><strong>{reward.eggGrowth ? '宠物蛋 +1' : '今日已成长'}</strong></span></div>{reward.coins === 0 && <p>复习让你记得更牢，今天的复习奖励已领取。</p>}<button className="study-primary" onClick={claim} disabled={session.rewardClaimed}>完成并领取奖励</button></div>}
    {session.stage === 'hatch' && <div className="hatch-screen"><div className="hatch-egg"><PetEgg progress={data.petState.egg.progress} target={data.petState.egg.target} large /></div><h2>宠物蛋准备好啦！</h2><p>一起欢迎新朋友小白。</p><button className="study-primary" onClick={hatch}>孵化小白</button></div>}
    {session.stage === 'completed' && <div className="completed-screen"><div className="completion-icon">{data.petState.egg.status === 'hatched' ? <WhitePet large /> : <Gift size={90} />}</div><h2>完成一次学习！</h2>{summaryContent}<p>{recommendation.primary?.message ?? '回小岛休息一下吧～'}</p><div className="session-next-actions">{recommendation.primary && (recommendation.restSuggested ? <RestSuggestion busy={starting} onContinue={() => nextSession(recommendation.primary!.request)} /> : <button className="study-primary" disabled={starting} onClick={() => nextSession(recommendation.primary!.request)}>{starting ? '准备学习中…' : recommendation.primary.label}</button>)}{recommendation.alternatives.map(item => <button className="session-secondary" key={item.kind} disabled={starting} onClick={() => nextSession(item.request)}>{item.label}</button>)}<button className="session-secondary" onClick={() => navigate('/')}>回到小岛</button></div></div>}
    {error && <p className="study-error" role="alert">{error}</p>}
  </main>
}


