import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const isSupabaseMode = import.meta.env.VITE_DATA_MODE === 'supabase'
let client: SupabaseClient | undefined
export function getSupabase() {
  const mode = import.meta.env.VITE_DATA_MODE || 'demo'
  if (!['demo', 'supabase'].includes(mode)) throw new Error('VITE_DATA_MODE must be demo or supabase.')
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for Supabase mode.')
  client ??= createClient(url, key, {
    db: { retry: false },
    global: {
      fetch: (input, init) => fetch(input, {
        ...init,
        signal: AbortSignal.any([AbortSignal.timeout(String(input).includes('/functions/v1/') ? 75_000 : 15_000), ...(init?.signal ? [init.signal] : [])]),
      }),
    },
    auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  return client
}
export const storageLabel = isSupabaseMode ? 'Saved to Supabase' : 'Saved in this browser'
