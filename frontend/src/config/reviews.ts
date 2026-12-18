import type { DimensionKey, ReviewScore } from '../features/reviews/types'

export const dimensions: { key: DimensionKey; label: string; hint: string }[] = [
  { key: 'outputQuality', label: 'Output quality', hint: 'Accuracy, craft and completeness of delivered work' },
  { key: 'attendance', label: 'Attendance', hint: 'Punctuality, availability and reliability' },
  { key: 'teamwork', label: 'Teamwork', hint: 'Collaboration, communication and helping others' },
]
export const scoreLabels: Record<ReviewScore, string> = {
  1: 'Well below expectations', 2: 'Below expectations', 3: 'Meets expectations',
  4: 'Exceeds expectations', 5: 'Outstanding',
}
