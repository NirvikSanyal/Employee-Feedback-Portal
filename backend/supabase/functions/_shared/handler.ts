import { askGemini } from './ai-client.ts'
import { authenticate, supabaseRequest } from './auth.ts'
import { corsHeaders } from './cors.ts'
import { prompts, schemas } from './prompts.ts'
import { boundedJson, errorResponse, HttpError, jsonResponse } from './responses.ts'
import { validateDraftResult, validateFeedbackResult, validateGrowthResult, validateInput } from './validation.ts'
import type { Action, Profile, ReviewRecord, Runtime } from './types.ts'

const profileColumns = 'id,auth_user_id,username,name,title,role,manager_id'
const reviewColumns = 'id,employee_id,manager_id,review_month,output_quality,attendance,teamwork,comment,created_at,updated_at'

export function createHandler(action: Action, runtime: Runtime) {
  return async (request: Request): Promise<Response> => {
    let cors = new Headers({ Vary: 'Origin' })
    try {
      cors = corsHeaders(request, runtime.env('ALLOWED_ORIGINS'))
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
      if (request.method !== 'POST') {
        const response = errorResponse(new HttpError(405, 'METHOD_NOT_ALLOWED', 'Use POST for this endpoint.'), cors)
        response.headers.set('Allow', 'POST, OPTIONS')
        return response
      }
      if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send this request as application/json.')
      }
      const body = await boundedJson(request, 32_768)
      const input = validateInput(action, body, runtime.now())
      const session = await authenticate(request, runtime)
      let target: Profile = session.profile
      if (action !== 'growth-summary') {
        if (session.profile.role !== 'manager') throw new HttpError(403, 'MANAGER_REQUIRED', 'Only managers can draft or check employee feedback.')
        const params = new URLSearchParams({
          select: profileColumns, id: `eq.${input!.employeeId}`, role: 'eq.employee', manager_id: `eq.${session.profile.id}`, limit: '1',
        })
        const targets = await supabaseRequest(session, `/rest/v1/profiles?${params}`, runtime)
        if (!Array.isArray(targets) || targets.length !== 1) throw new HttpError(404, 'EMPLOYEE_NOT_FOUND', 'That employee is not assigned to you.')
        target = targets[0] as Profile
      } else if (session.profile.role !== 'employee') {
        throw new HttpError(403, 'EMPLOYEE_REQUIRED', 'Growth summaries are available for your own employee history.')
      }
      const params = new URLSearchParams({
        select: reviewColumns, employee_id: `eq.${target.id}`,
        order: 'review_month.desc', limit: action === 'growth-summary' ? '12' : '3',
      })
      if (input) params.set('review_month', `lt.${input.month}-01`)
      const history = await supabaseRequest(session, `/rest/v1/reviews?${params}`, runtime)
      if (!Array.isArray(history)) throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The review history could not be read.')
      const rows = history as ReviewRecord[]
      if (action === 'growth-summary' && !rows.length) throw new HttpError(422, 'NO_REVIEWS', 'A submitted check-in is needed before a growth summary can be created.')
      if (!runtime.env('AI_API_KEY')) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'The assistant is not configured yet. You can still submit your review.')
      const quota = await supabaseRequest(session, '/rest/v1/rpc/consume_ai_quota', runtime, { method: 'POST', body: '{}' })
      if (quota !== true) throw new HttpError(429, 'USER_AI_LIMIT', 'You have reached today’s assistant allowance. You can still submit reviews.')
      const context = {
        employee: { name: target.name, title: target.title },
        ...(input ? { month: input.month, scores: input.scores, ...(input.notes ? { notes: input.notes } : { comment: input.comment }) } : {}),
        history: rows.map(row => ({
          month: row.review_month.slice(0, 7),
          scores: { outputQuality: row.output_quality, attendance: row.attendance, teamwork: row.teamwork },
          comment: row.comment,
        })),
      }
      const raw = await askGemini(prompts[action], context, schemas[action], runtime)
      const data = action === 'draft-comment' ? validateDraftResult(raw)
        : action === 'check-feedback' ? validateFeedbackResult(raw, input!.comment!)
        : validateGrowthResult(raw, rows.map(row => row.review_month.slice(0, 7)))
      return jsonResponse({ data, meta: { provider: 'gemini', model: runtime.env('AI_MODEL') || 'gemini-3.5-flash-lite', historyCount: rows.length } }, 200, cors)
    } catch (error) { return errorResponse(error, cors) }
  }
}
