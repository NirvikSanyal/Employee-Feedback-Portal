import type { CSSProperties } from 'react'
import type { Review, ReviewScore } from '../features/reviews/types'

export type CustomStyle = CSSProperties & Record<`--${string}`, string | number>
export const overall = (review: Pick<Review, 'scores'>) =>
  (review.scores.outputQuality + review.scores.attendance + review.scores.teamwork) / 3
export const formatScore = (value: number) => value.toFixed(1)
export const roundedScore = (value: number) => Math.min(5, Math.max(1, Math.round(value))) as ReviewScore
export const scoreColor = (value: number) => `var(--s${roundedScore(value)})`
export const scoreStyle = (value: number): CustomStyle => ({
  '--c': scoreColor(value), '--tint': `var(--t${roundedScore(value)})`,
})
export const newestFirst = (a: Review, b: Review) => b.month.localeCompare(a.month)
