import { HttpError } from './responses.ts'
import type { Action, FeedbackResult, GrowthResult, ManagerInput, Scores } from './types.ts'

export function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'INVALID_INPUT', 'Expected a JSON object.')
  }
  return value as Record<string, unknown>
}
export function text(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new HttpError(400, 'INVALID_INPUT', `${field} must contain ${min} to ${max} characters.`)
  }
  return value.trim()
}
export function currentMonth(now: Date) {
  const values = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(now)
  return `${values.find(value => value.type === 'year')!.value}-${values.find(value => value.type === 'month')!.value}`
}
export function validateInput(action: Action, value: unknown, now: Date): ManagerInput | null {
  const input = object(value)
  const allowed = action === 'growth-summary' ? [] : ['employeeId', 'month', 'scores', action === 'draft-comment' ? 'notes' : 'comment']
  if (Object.keys(input).some(key => !allowed.includes(key))) throw new HttpError(400, 'INVALID_INPUT', 'The request contains unexpected fields.')
  if (action === 'growth-summary') return null
  const employeeId = text(input.employeeId, 'employeeId', 1, 64)
  if (!/^[a-zA-Z0-9_-]+$/.test(employeeId)) throw new HttpError(400, 'INVALID_INPUT', 'Invalid employee ID.')
  const month = text(input.month, 'month', 7, 7)
  if (!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > currentMonth(now)) {
    throw new HttpError(400, 'INVALID_INPUT', 'Choose a valid review month that is not in the future.')
  }
  const scores = object(input.scores)
  const keys = ['outputQuality', 'attendance', 'teamwork'] as const
  if (Object.keys(scores).length !== 3 || !keys.every(key => typeof scores[key] === 'number' && Number.isInteger(scores[key]) && scores[key] >= 1 && scores[key] <= 5)) {
    throw new HttpError(400, 'INVALID_INPUT', 'All three scores must be integers from 1 to 5.')
  }
  return {
    employeeId, month, scores: scores as Scores,
    ...(action === 'draft-comment' ? { notes: text(input.notes, 'notes', 10, 5000) } : { comment: text(input.comment, 'comment', 20, 5000) }),
  }
}

const outputError = () => new HttpError(502, 'INVALID_AI_RESPONSE', 'The assistant returned an invalid answer. Your review has not been changed.')
function outputText(value: unknown, min = 1, max = 2000) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw outputError()
  return value.trim()
}
function list(value: unknown, max: number) {
  if (!Array.isArray(value) || value.length > max) throw outputError()
  return value
}
function outputObject(value: unknown) {
  try { return object(value) } catch { throw outputError() }
}
function monthReferences(value: unknown, available: Set<string>) {
  const months = list(value, 12).map(month => outputText(month, 7, 7))
  if (!months.length || months.some(month => !available.has(month))) throw outputError()
  return [...new Set(months)]
}
export function validateDraftResult(value: unknown) {
  const result = outputObject(value)
  return { comment: outputText(result.comment, 20, 5000) }
}
export function validateFeedbackResult(value: unknown, comment: string): FeedbackResult {
  const result = outputObject(value)
  if (!['aligned', 'partial', 'mismatch'].includes(String(result.alignment))) throw outputError()
  const kinds = ['mismatch', 'missing', 'vague', 'bias', 'tone', 'no_next_step']
  const issues = list(result.issues, 5).map(value => {
    const issue = outputObject(value)
    if (!kinds.includes(String(issue.kind))) throw outputError()
    const quote = outputText(issue.quote, 0, 300)
    if (quote && !comment.includes(quote)) throw outputError()
    return { kind: String(issue.kind), quote, note: outputText(issue.note, 1, 1000), fix: outputText(issue.fix, 1, 1000) }
  })
  if (result.alignment === 'mismatch' && !issues.some(issue => issue.kind === 'mismatch')) throw outputError()
  return { alignment: result.alignment as FeedbackResult['alignment'], summary: outputText(result.summary, 1, 1000), issues }
}
export function validateGrowthResult(value: unknown, availableMonths: string[]): GrowthResult {
  const result = outputObject(value)
  if (!['improving', 'steady', 'declining', 'mixed'].includes(String(result.trend))) throw outputError()
  const available = new Set(availableMonths)
  return {
    trend: result.trend as GrowthResult['trend'], headline: outputText(result.headline),
    strengths: list(result.strengths, 3).map(value => outputText(value, 1, 500)),
    focus: list(result.focus, 2).map(value => {
      const focus = outputObject(value)
      return { area: outputText(focus.area, 1, 100), why: outputText(focus.why, 1, 1000), action: outputText(focus.action, 1, 1000), months: monthReferences(focus.months, available) }
    }),
    themes: list(result.themes, 3).map(value => outputText(value, 1, 500)),
    referenceMonths: monthReferences(result.referenceMonths, available),
  }
}
