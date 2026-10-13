import type { UserSettings } from '../types/settings'
import type { Word } from '../types/content'
import { mediaService } from './mediaService'
import { bundledAudioUrl } from './bundledAudio'

let playbackId = 0
let stopActive: (() => void) | undefined

export function cancelSpeech(): void {
  playbackId++
  stopActive?.()
  stopActive = undefined
  try { if (typeof window !== 'undefined') window.speechSynthesis?.cancel?.() } catch { /* Some mobile browsers expose an incomplete speech API. */ }
}

export async function playWord(word: Word, settings: UserSettings): Promise<void> {
  if (!settings.soundEnabled) return
  cancelSpeech()
  const ownPlayback = playbackId
  if (word.audioMediaId) {
    try {
      const blob = await mediaService.get(word.audioMediaId)
      if (ownPlayback !== playbackId) return
      if (blob) {
        const url = URL.createObjectURL(blob)
        await playRecording(url, 1, () => URL.revokeObjectURL(url))
        return
      }
    } catch { /* Fall through to device speech. */ }
  }
  if (ownPlayback !== playbackId) return
  await speakText(word.english, settings, settings.ttsRate)
}

export async function playWordThenSentence(word: Word, sentence: string, settings: UserSettings, shouldContinue: () => boolean): Promise<void> {
  const wordPlayback = playWord(word, settings)
  const ownPlayback = playbackId
  await wordPlayback
  if (!settings.soundEnabled || ownPlayback !== playbackId || !shouldContinue()) return
  await new Promise<void>(resolve => window.setTimeout(resolve, 600))
  if (ownPlayback === playbackId && shouldContinue()) await playText(sentence, settings)
}

export async function playText(text: string, settings: UserSettings, rate = settings.ttsRate): Promise<void> {
  if (!settings.soundEnabled || !text.trim()) return
  cancelSpeech()
  await speakText(text, settings, rate)
}

async function speakText(text: string, settings: UserSettings, rate: number): Promise<void> {
  if (!settings.soundEnabled || !text.trim()) return
  const ownPlayback = playbackId
  const recording = bundledAudioUrl(text)
  if (recording && typeof Audio === 'function') {
    try { await playRecording(recording, rate / 0.85); return }
    catch { /* If a bundled file cannot load, try device speech. */ }
  }
  if (ownPlayback !== playbackId) return
  if (typeof window.speechSynthesis?.speak !== 'function' || typeof SpeechSynthesisUtterance !== 'function') throw new Error('当前浏览器无法朗读这个内容，请用 Chrome 或 Edge 打开。')
  try {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = rate
    const voices = window.speechSynthesis.getVoices?.() ?? []
    const voice = voices.find(item => item.lang.toLowerCase().startsWith('en-us')) ?? voices.find(item => item.lang.toLowerCase().startsWith('en'))
    if (voice) utterance.voice = voice
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => { stopActive = undefined; reject(new Error('暂时无法播放声音')) }, 8000)
      const finish = () => { window.clearTimeout(timeout); if (stopActive === stop) stopActive = undefined; resolve() }
      const fail = () => { window.clearTimeout(timeout); if (stopActive === stop) stopActive = undefined; reject(new Error('暂时无法播放声音')) }
      const stop = () => { window.clearTimeout(timeout); stopActive = undefined; resolve() }
      stopActive = stop
      utterance.onend = finish
      utterance.onerror = fail
      window.speechSynthesis.speak(utterance)
    })
  } catch { throw new Error('暂时无法播放声音') }
}

function playRecording(url: string, playbackRate: number, dispose: () => void = () => {}): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const audio = new Audio(url)
    audio.playbackRate = Math.min(2, Math.max(0.5, playbackRate))
    let settled = false
    const cleanup = () => {
      window.clearTimeout(timeout)
      audio.removeEventListener('ended', finish)
      audio.removeEventListener('error', fail)
      if (stopActive === stop) stopActive = undefined
      dispose()
    }
    const finish = () => { if (settled) return; settled = true; cleanup(); resolve() }
    const fail = () => { if (settled) return; settled = true; audio.pause(); cleanup(); reject(new Error('暂时无法播放声音')) }
    const stop = () => { audio.pause(); finish() }
    const timeout = window.setTimeout(fail, 15000)
    stopActive = stop
    audio.addEventListener('ended', finish)
    audio.addEventListener('error', fail)
    try { audio.play().catch(fail) } catch { fail() }
  })
}
