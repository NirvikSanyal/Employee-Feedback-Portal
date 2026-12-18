import { employees, manager } from '../mocks/users'
import { createSampleReviews } from '../mocks/reviews'
import { dimensions } from '../config/reviews'
import { currentMonth } from '../utils/dates'
import type { Review, ReviewInput } from '../features/reviews/types'

const STORAGE_KEY = 'cadence.react.reviews.v1'

function isReview(value: unknown): value is Review {
  if (!value || typeof value !== 'object') return false
  const row = value as Review
  return typeof row.id === 'string'
    && employees.some(employee => employee.id === row.employeeId)
    && row.managerId === manager.id
    && typeof row.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)
    && typeof row.comment === 'string'
    && typeof row.createdAt === 'string' && Number.isFinite(Date.parse(row.createdAt))
    && typeof row.updatedAt === 'string' && Number.isFinite(Date.parse(row.updatedAt))
    && !!row.scores && dimensions.every(({ key }) => Number.isInteger(row.scores[key]) && row.scores[key] >= 1 && row.scores[key] <= 5)
}

export function loadReviews(): Review[] {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === null) return createSampleReviews()
  let rows: unknown
  try { rows = JSON.parse(stored) }
  catch { throw new Error('Saved browser reviews could not be read. Your existing data has not been changed.') }
  if (!Array.isArray(rows) || !rows.every(isReview)) {
    throw new Error('Saved browser reviews could not be read. Your existing data has not been changed.')
  }
  return rows
}

export function saveReview(input: ReviewInput): Review {
  if (input.month > currentMonth()) throw new Error('Future months cannot be reviewed.')
  const rows = loadReviews()
  const existing = rows.find(row => row.employeeId === input.employeeId && row.month === input.month)
  const timestamp = new Date().toISOString()
  const review: Review = {
    ...input, comment: input.comment.trim(), id: existing?.id ?? crypto.randomUUID(),
    createdAt: existing?.createdAt ?? timestamp, updatedAt: timestamp,
  }
  if (!isReview(review) || review.comment.length < 20 || review.comment.length > 5000) {
    throw new Error('Add three scores from 1 to 5 and a comment between 20 and 5,000 characters.')
  }
  const next = [...rows.filter(row => row.id !== review.id), review]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  return review
}

export function isReviewStorageEvent(event: StorageEvent) {
  return event.key === STORAGE_KEY || event.key === null
}
