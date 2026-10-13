import { Turtle, Volume2 } from 'lucide-react'

export function AudioButton({ onClick, label, slow = false, compact = false, primary = false }: { onClick: () => void; label: string; slow?: boolean; compact?: boolean; primary?: boolean }) {
  return <button type="button" className={`lesson-audio-button ${compact ? 'compact' : ''} ${primary ? 'primary' : ''} ${slow ? 'slow' : ''}`} onClick={onClick} aria-label={label}>
    {slow ? <Turtle size={compact ? 19 : 23} /> : <Volume2 size={compact ? 19 : 23} />}<span>{label}</span>
  </button>
}
