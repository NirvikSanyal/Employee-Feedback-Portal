import { boundedJson, HttpError } from './responses.ts'
import type { JsonSchema, Runtime } from './types.ts'

export async function askGemini(system: string, input: unknown, schema: JsonSchema, runtime: Runtime): Promise<unknown> {
  const key = runtime.env('AI_API_KEY')
  const model = runtime.env('AI_MODEL') || 'gemini-3.5-flash-lite'
  if (!key) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'The assistant is not configured yet. You can still submit your review.')
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'The assistant model configuration is invalid.')
  let response!: Response
  const signal = AbortSignal.timeout(20_000)
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, attempt * 400))
      response = await runtime.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 2500, responseMimeType: 'application/json', responseJsonSchema: schema },
        }),
      })
      if (response.ok) break
      const problem = await boundedJson(response, 16_384).catch(() => null) as { error?: { status?: unknown } } | null
      const status = problem?.error?.status
      // Record only status codes, never provider messages, keys, prompts or review text.
      console.warn('Gemini request rejected', {
        httpStatus: response.status, model, attempt: attempt + 1,
        providerStatus: typeof status === 'string' && /^[A-Z_]{1,50}$/.test(status) ? status : 'UNKNOWN',
      })
      if (![500, 502, 503, 504].includes(response.status) || attempt === 2) break
    }
  } catch { throw new HttpError(504, 'AI_TIMEOUT', 'The assistant did not respond in time. Your review has not been changed.') }
  if (response.status === 429) throw new HttpError(429, 'AI_QUOTA_EXCEEDED', 'The free AI quota is temporarily exhausted. Try again later. Your saved reviews have not been changed.')
  if (response.status === 401 || response.status === 403) throw new HttpError(503, 'AI_ACCESS_DENIED', 'The AI provider denied access. Ask your manager to check the assistant configuration. Your saved reviews have not been changed.')
  if (response.status === 404) throw new HttpError(503, 'AI_MODEL_UNAVAILABLE', 'The configured AI model is unavailable. Ask your manager to check the assistant configuration.')
  if (!response.ok) throw new HttpError(502, 'AI_UNAVAILABLE', 'The AI provider is temporarily unavailable. Please try again shortly. Your saved reviews have not been changed.')
  try {
    const body = await boundedJson(response, 100_000) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }
    const candidate = body.candidates?.[0]
    if (!candidate || candidate.finishReason !== 'STOP') throw new Error('Incomplete or blocked output')
    const text = candidate.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('').trim()
    if (!text) throw new Error('Empty output')
    return JSON.parse(text)
  } catch { throw new HttpError(502, 'INVALID_AI_RESPONSE', 'The assistant returned an unreadable answer. Please try again.') }
}
