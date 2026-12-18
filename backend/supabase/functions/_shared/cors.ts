import { HttpError } from './responses.ts'

export function corsHeaders(request: Request, configured?: string) {
  const origin = request.headers.get('Origin')
  const allowed = (configured ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(value => value.trim()).filter(Boolean)
  if (origin && !allowed.includes(origin)) throw new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'This frontend origin is not allowed.')
  const headers = new Headers({
    Vary: 'Origin', 'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-region',
    'Access-Control-Max-Age': '600',
  })
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  return headers
}
