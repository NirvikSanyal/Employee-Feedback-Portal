export class HttpError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message); this.name = 'HttpError'; this.status = status; this.code = code
  }
}
export function jsonResponse(body: unknown, status: number, cors: HeadersInit = {}) {
  const headers = new Headers(cors)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  headers.set('Cache-Control', 'no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(JSON.stringify(body), { status, headers })
}
export function errorResponse(error: unknown, cors: HeadersInit = {}) {
  const known = error instanceof HttpError
  return jsonResponse({ error: {
    code: known ? error.code : 'INTERNAL_ERROR',
    message: known ? error.message : 'The request could not be completed. Please try again.',
  } }, known ? error.status : 500, cors)
}

export async function boundedJson(response: Request | Response, maxBytes: number): Promise<unknown> {
  const declared = Number(response.headers.get('Content-Length') || 0)
  if (declared > maxBytes) throw new HttpError(413, 'BODY_TOO_LARGE', 'The request is too large.')
  if (!response.body) throw new HttpError(400, 'INVALID_JSON', 'A JSON request body is required.')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        throw new HttpError(413, 'BODY_TOO_LARGE', 'The request is too large.')
      }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
  catch { throw new HttpError(400, 'INVALID_JSON', 'The request body must be valid JSON.') }
}
