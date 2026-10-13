import { Check, RotateCcw } from 'lucide-react'
import type { Question, QuestionType } from '../../types/learning'
import { AudioButton } from './AudioButton'
import { retryHint } from '../../services/learningEngine/retryEngine'
import { exerciseType } from '../../services/learningEngine/questionFactory'

export function getRetryMessage(type: QuestionType, variant?: Question['variant']): string {
  return retryHint({ type, variant })
}

export function FeedbackPanel({ feedback, questionType, questionVariant, english, chinese, sentence, onContinue, onWordAudio, onSentenceAudio, onRetryAudio, onSlowRetryAudio }: {
  feedback: 'correct' | 'retry' | 'reveal'; questionType: QuestionType; english: string; chinese: string; sentence: string;
  questionVariant?: Question['variant']; onContinue: () => void; onWordAudio: () => void; onSentenceAudio: () => void;
  onRetryAudio?: () => void; onSlowRetryAudio?: () => void
}) {
  const type = exerciseType({ type: questionType, variant: questionVariant })
  const canRepeatAudio = ['listen-image', 'listen-word', 'sentence-listening', 'sentence-order'].includes(type)
  return <div className={`lesson-feedback ${feedback}`} role="status">
    <div className="lesson-feedback-title">{feedback === 'correct' ? <Check size={23} /> : <RotateCcw size={21} />}<strong>{feedback === 'correct' ? '太棒啦！' : feedback === 'retry' ? '再想一想～' : '没关系，我们记住它'}</strong></div>
    {feedback === 'retry' ? <><p className="lesson-feedback-tip">{getRetryMessage(questionType, questionVariant)}</p>
      {canRepeatAudio && onRetryAudio && <div className="lesson-feedback-replay"><AudioButton onClick={onRetryAudio} label="再听一次" compact />{onSlowRetryAudio && <AudioButton onClick={onSlowRetryAudio} label="慢速" slow compact />}</div>}
    </> : <div className="lesson-feedback-learning">
      <div className="lesson-feedback-word"><strong>{english}</strong><span>{chinese}</span><AudioButton onClick={onWordAudio} label="听单词" compact /></div>
      {sentence && <div className="lesson-feedback-sentence"><span>{sentence}</span>{feedback === 'reveal' && <AudioButton onClick={onSentenceAudio} label="听句子" compact />}</div>}
    </div>}
    <button type="button" className="lesson-continue" onClick={onContinue}>{feedback === 'retry' ? '再试一次' : '继续'}</button>
  </div>
}
