const animals = [['cat', 'cats'], ['dog', 'dogs'], ['bird', 'birds'], ['fish', 'fish'], ['rabbit', 'rabbits']] as const
const key = (text: string) => text.trim().toLowerCase().replace(/[.!?]+$/g, '').replace(/\s+/g, ' ')
const phrases = new Set(animals.flatMap(([word, plural]) => [word, `this is a ${word}`, `i like ${plural}`, `i have a ${word}`]))

/** Exact recordings only: never assemble sentences from individual word recordings. */
export function bundledAudioUrl(text: string): string | undefined {
  const phrase = key(text)
  return phrases.has(phrase) ? `/audio/en/${phrase.replace(/ /g, '-')}.wav` : undefined
}
