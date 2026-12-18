import type { Review, ReviewInput } from '../features/reviews/types'
import type { ReviewRow } from '../types/database'
import { currentMonth } from '../utils/dates'
import { loadReviews, saveReview } from './reviewStorage'
import { getSupabase, isSupabaseMode } from './supabase'

const mapReview = (row: ReviewRow): Review => ({
  id: row.id, employeeId: row.employee_id, managerId: row.manager_id, month: row.review_month.slice(0, 7),
  scores: { outputQuality: row.output_quality, attendance: row.attendance, teamwork: row.teamwork },
  comment: row.comment, createdAt: row.created_at, updatedAt: row.updated_at,
})
export async function fetchReviews(): Promise<Review[]> {
  if (!isSupabaseMode) return loadReviews()
  const { data, error } = await getSupabase().from('reviews').select('*').order('review_month', { ascending: false })
  if (error) throw new Error('Reviews could not be loaded from Supabase. Check your connection and database access.')
  return (data as ReviewRow[]).map(mapReview)
}
export async function submitReview(input: ReviewInput): Promise<Review> {
  if (!isSupabaseMode) return saveReview(input)
  if (!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(input.month) || input.month > currentMonth()) throw new Error('Choose a valid review month that is not in the future.')
  if (!Object.values(input.scores).every(score => Number.isInteger(score) && score >= 1 && score <= 5)) throw new Error('All three scores must be integers from 1 to 5.')
  const comment = input.comment.trim()
  if (comment.length < 20 || comment.length > 5000) throw new Error('Write a comment between 20 and 5,000 characters.')
  const { data, error } = await getSupabase().from('reviews').upsert({
    employee_id: input.employeeId, manager_id: input.managerId, review_month: `${input.month}-01`,
    output_quality: input.scores.outputQuality, attendance: input.scores.attendance, teamwork: input.scores.teamwork, comment,
  }, { onConflict: 'employee_id,review_month' }).select('*').single()
  if (error) throw new Error('The review could not be saved to Supabase. Check your connection and permission to review this employee.')
  window.dispatchEvent(new Event('cadence:reviews-updated'))
  return mapReview(data as ReviewRow)
}
