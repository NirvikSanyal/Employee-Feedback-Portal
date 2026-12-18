import { boundedJson, HttpError } from './responses.ts'
import type { Profile, Runtime, Session } from './types.ts'

function publicKey(env: Runtime['env']) {
  const explicit = env('SUPABASE_PUBLISHABLE_KEY') || env('SUPABASE_ANON_KEY')
  if (explicit) return explicit
  try {
    const keys: unknown = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}')
    if (keys && typeof keys === 'object') return Object.values(keys).find(key => typeof key === 'string') as string | undefined
  } catch { /* Invalid runtime configuration is handled below. */ }
  return undefined
}
export async function supabaseRequest(session: Pick<Session, 'baseUrl' | 'headers'>, path: string, runtime: Runtime, init?: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await runtime.fetch(`${session.baseUrl}${path}`, {
      ...init, headers: { ...session.headers, ...init?.headers },
      signal: AbortSignal.timeout(10_000),
    })
  } catch { throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database could not be reached. Please try again.') }
  if (!response.ok) {
    if (response.status === 401) throw new HttpError(401, 'UNAUTHENTICATED', 'Your session has expired. Sign in again.')
    if (response.status === 403) throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this action.')
    throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database request could not be completed.')
  }
  try { return await boundedJson(response, 250_000) }
  catch { throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database returned an unreadable response.') }
}
export async function authenticate(request: Request, runtime: Runtime): Promise<Session> {
  const authorization = request.headers.get('Authorization') || ''
  if (!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization) || authorization.length > 16_384) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in before using the assistant.')
  }
  const baseUrl = runtime.env('SUPABASE_URL')?.replace(/\/$/, '')
  const key = publicKey(runtime.env)
  if (!baseUrl || !key) throw new HttpError(503, 'NOT_CONFIGURED', 'The backend database is not configured.')
  const session = { baseUrl, headers: { apikey: key, Authorization: authorization, 'Content-Type': 'application/json' } }
  const user = await supabaseRequest(session, '/auth/v1/user', runtime)
  if (!user || typeof user !== 'object' || typeof (user as { id?: unknown }).id !== 'string') {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Your identity could not be verified.')
  }
  const params = new URLSearchParams({ select: 'id,auth_user_id,username,name,title,role,manager_id', auth_user_id: `eq.${(user as { id: string }).id}`, limit: '1' })
  const profiles = await supabaseRequest(session, `/rest/v1/profiles?${params}`, runtime)
  if (!Array.isArray(profiles) || profiles.length !== 1 || !['manager', 'employee'].includes(profiles[0]?.role)) {
    throw new HttpError(403, 'PROFILE_REQUIRED', 'Your account has not been linked to a team profile.')
  }
  return { ...session, profile: profiles[0] as Profile }
}
