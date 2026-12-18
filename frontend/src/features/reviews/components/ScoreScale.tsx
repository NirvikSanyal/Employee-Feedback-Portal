import type { KeyboardEvent } from 'react'
import { scoreLabels } from '../../../config/reviews'
import type { DimensionKey, ReviewScore } from '../types'
import { scoreStyle } from '../../../utils/reviews'

export function ScoreScale({ dimension, label, hint, value, onChange, disabled }: {
  dimension: DimensionKey; label: string; hint: string; value: ReviewScore | 0; onChange: (score: ReviewScore) => void; disabled?: boolean
}) {
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    if (!['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1
    const next = (event.key === 'Home' ? 1 : event.key === 'End' ? 5 : Math.max(1, Math.min(5, (value || 1) + direction))) as ReviewScore
    onChange(next)
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-score="${next}"]`)?.focus()
  }
  return <div className="dim">
    <div><span className="dim-label" id={`label-${dimension}`}>{label}</span><span className="dim-hint" id={`hint-${dimension}`}>{hint}</span></div>
    <div className="scale" role="radiogroup" aria-labelledby={`label-${dimension}`} aria-describedby={`hint-${dimension}`} style={scoreStyle(value || 3)} onKeyDown={keyboard}>
      {([1,2,3,4,5] as ReviewScore[]).map(score => <button
        key={score} type="button" disabled={disabled} className={`tile${score < value ? ' under' : ''}`}
        role="radio" aria-checked={score === value} aria-label={`${score}, ${scoreLabels[score]}`}
        data-score={score} tabIndex={score === (value || 1) ? 0 : -1} onClick={() => onChange(score)}
      >{score}</button>)}
    </div>
    <p className="dim-caption">{value ? scoreLabels[value] : '\u00a0'}</p>
  </div>
}
