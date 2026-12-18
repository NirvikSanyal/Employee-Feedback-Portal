import { FunctionRegion, FunctionsHttpError } from '@supabase/supabase-js'
import { previewCheck, previewDraft, previewGrowth, type FeedbackCheck, type GrowthSummary } from '../mocks/assistant'
import type { Review, ReviewDraft } from '../features/reviews/types'
import { getSupabase, isSupabaseMode } from './supabase'

export type AssistantCheck = FeedbackCheck & { alignment?: string; summary?: string }
export type AssistantGrowth = GrowthSummary & { themes?: string[]; referenceMonths?: string[] }
async function invoke<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await getSupabase().functions.invoke(name, {
    body: body as Record<string, unknown>,
    // This route is verified to work with the configured Gemini free-tier account.
    region: FunctionRegion.ApSouth1,
  })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null)
      if (typeof details?.error?.message === 'string') throw new Error(details.error.message)
    }
    throw new Error('The assistant could not be reached. Your review has not been changed.')
  }
  if (!data || typeof data !== 'object' || !data.data) throw new Error('The assistant returned an unreadable response.')
  return data.data as T
}
export async function draftComment(employeeId: string, month: string, draft: ReviewDraft) {
  if (!isSupabaseMode) return previewDraft(draft)
  const result = await invoke<{ comment: string }>('draft-comment', { employeeId, month, scores: draft.scores, notes: draft.notes })
  return result.comment
}
export async function checkFeedback(employeeId: string, month: string, draft: ReviewDraft): Promise<AssistantCheck> {
  if (!isSupabaseMode) return previewCheck(draft)
  return invoke<AssistantCheck>('check-feedback', { employeeId, month, scores: draft.scores, comment: draft.comment })
}
export async function growthSummary(reviews: Review[]): Promise<AssistantGrowth> {
  if (!isSupabaseMode) return previewGrowth(reviews)
  const result = await invoke<AssistantGrowth>('growth-summary', {})
  const labels: Record<string, string> = { improving: 'Trending up', steady: 'Holding steady', declining: 'Trending down', mixed: 'Mixed' }
  return { ...result, trend: labels[result.trend] || result.trend }
}
