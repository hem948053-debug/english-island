import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialData } from '../data/demoCourse'
import { cancelSpeech, playText, playWord, playWordThenSentence } from './audioService'

afterEach(() => { cancelSpeech(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('audio fallback', () => {
  it('plays a new word, waits 600 ms, then plays its sentence once', async () => {
    vi.useFakeTimers()
    const heard: string[] = []
    class Utterance {
      lang = ''
      rate = 1
      voice: unknown
      onend?: () => void
      onerror?: () => void
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('window', {
      setTimeout, clearTimeout,
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: { cancel: vi.fn(), getVoices: () => [], speak: (item: Utterance) => { heard.push(item.text); queueMicrotask(() => item.onend?.()) } },
    })
    const data = createInitialData()
    const sequence = playWordThenSentence(data.words[0], 'This is a cat.', data.settings, () => true)
    await vi.waitFor(() => expect(heard).toEqual(['cat']))
    await vi.advanceTimersByTimeAsync(599)
    expect(heard).toEqual(['cat'])
    await vi.advanceTimersByTimeAsync(1)
    await sequence
    expect(heard).toEqual(['cat', 'This is a cat.'])
    vi.useRealTimers()
  })
  it('uses the requested slow rate for sentence playback', async () => {
    const rates: number[] = []
    class Utterance {
      lang = ''
      rate = 1
      voice: unknown
      onend?: () => void
      onerror?: () => void
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('window', {
      setTimeout, clearTimeout,
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: { cancel: vi.fn(), getVoices: () => [], speak: (item: Utterance) => { rates.push(item.rate); queueMicrotask(() => item.onend?.()) } },
    })
    const settings = createInitialData().settings
    await playText('This is a cat.', settings, 0.68)
    expect(rates).toEqual([0.68])
  })
  it.each(['manual', 'cancel'])('stops the pending automatic sentence after %s playback interruption', async interruption => {
    vi.useFakeTimers()
    const heard: string[] = []
    class Utterance {
      lang = ''; rate = 1; voice: unknown
      onend?: () => void; onerror?: () => void
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('window', {
      setTimeout, clearTimeout, SpeechSynthesisUtterance: Utterance,
      speechSynthesis: { cancel: vi.fn(), getVoices: () => [], speak: (item: Utterance) => { heard.push(item.text); queueMicrotask(() => item.onend?.()) } },
    })
    const data = createInitialData()
    const sequence = playWordThenSentence(data.words[0], 'This is a cat.', data.settings, () => true)
    await vi.advanceTimersByTimeAsync(200)
    expect(heard).toEqual(['cat'])
    if (interruption === 'manual') await playText('My chosen sentence.', data.settings)
    else cancelSpeech()
    await vi.advanceTimersByTimeAsync(1000)
    await sequence
    expect(heard).toEqual(interruption === 'manual' ? ['cat', 'My chosen sentence.'] : ['cat'])
  })
  it('does not resume the automatic sentence when the word itself was cancelled', async () => {
    vi.useFakeTimers()
    const heard: string[] = []
    class Utterance { lang = ''; rate = 1; constructor(public text: string) {} }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('window', {
      setTimeout, clearTimeout, SpeechSynthesisUtterance: Utterance,
      speechSynthesis: { cancel: vi.fn(), getVoices: () => [], speak: (item: Utterance) => heard.push(item.text) },
    })
    const data = createInitialData()
    const sequence = playWordThenSentence(data.words[0], 'This is a cat.', data.settings, () => true)
    cancelSpeech()
    await vi.advanceTimersByTimeAsync(1000)
    await sequence
    expect(heard).toEqual(['cat'])
  })
  it('reports unavailable speech without breaking learning data', async () => {
    vi.stubGlobal('window', {})
    const data = createInitialData()
    await expect(playWord(data.words[0], data.settings)).rejects.toThrow('当前浏览器无法朗读')
    expect(data.words[0].english).toBe('cat')
  })
})

describe('bundled audio without device TTS', () => {
  function setup(fail = false, finish = true) {
    const played: { src: string; rate: number; paused: boolean }[] = []
    class RecordedAudio {
      playbackRate = 1
      record: typeof played[number]
      listeners = new Map<string, () => void>()
      constructor(src: string) { this.record = { src, rate:1, paused:false } }
      addEventListener(name: string, listener: () => void) { this.listeners.set(name, listener) }
      removeEventListener(name: string) { this.listeners.delete(name) }
      pause() { this.record.paused = true }
      play() { this.record.rate = this.playbackRate; played.push(this.record); if (fail) return Promise.reject(new Error('cannot load')); if (finish) queueMicrotask(() => this.listeners.get('ended')?.()); return Promise.resolve() }
    }
    vi.stubGlobal('Audio', RecordedAudio)
    vi.stubGlobal('window', { setTimeout, clearTimeout })
    return played
  }
  it('plays exact word and sentence recordings including slow audio with no speech API', async () => {
    const played = setup()
    const data = createInitialData()
    await playWord(data.words[0], data.settings)
    await playText('This is a cat.', data.settings)
    await playText('This is a cat.', data.settings, 0.68)
    expect(played.map(item => item.src)).toEqual(['/audio/en/cat.wav','/audio/en/this-is-a-cat.wav','/audio/en/this-is-a-cat.wav'])
    expect(played[2].rate).toBeCloseTo(0.8)
  })
  it('cancels recorded speech and prevents the pending automatic sentence', async () => {
    vi.useFakeTimers()
    const played = setup(false, false)
    const data = createInitialData()
    const sequence = playWordThenSentence(data.words[0], 'This is a cat.', data.settings, () => true)
    cancelSpeech()
    await sequence
    await vi.advanceTimersByTimeAsync(1000)
    expect(played).toHaveLength(1); expect(played[0].paused).toBe(true)
  })
  it('falls back to device speech if a recording cannot load', async () => {
    setup(true)
    class Utterance { lang = ''; rate = 1; onend?: () => void; constructor(public text: string) {} }
    const heard: string[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('window', { setTimeout, clearTimeout, speechSynthesis: { cancel: () => {}, getVoices: () => [], speak: (item: Utterance) => { heard.push(item.text); queueMicrotask(() => item.onend?.()) } } })
    await playText('cat', createInitialData().settings)
    expect(heard).toEqual(['cat'])
  })
  it('does not invent audio for a custom sentence without an exact recording', async () => {
    const played = setup()
    await expect(playText('A custom textbook sentence.', createInitialData().settings)).rejects.toThrow('Chrome')
    expect(played).toHaveLength(0)
  })
})
