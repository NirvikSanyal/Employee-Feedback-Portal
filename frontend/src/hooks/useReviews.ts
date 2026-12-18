import { useCallback, useEffect, useRef, useState } from 'react'
import { isReviewStorageEvent, loadReviews } from '../services/reviewStorage'
import { fetchReviews } from '../services/reviews'
import { isSupabaseMode } from '../services/supabase'
import type { Review } from '../features/reviews/types'
function initialState(): { reviews: Review[]; error: string; loading: boolean } {
  if (isSupabaseMode) return { reviews: [], error: '', loading: true }
  try { return { reviews: loadReviews(), error: '', loading: false } }
  catch (cause) { return { reviews: [], error: cause instanceof Error ? cause.message : 'Browser storage is unavailable.', loading: false } }
}
export function useReviews() {
  const [state, setState] = useState(initialState)
  const version = useRef(0)
  const refresh = useCallback(async () => {
    const current = ++version.current
    try {
      const reviews = await fetchReviews()
      if (current === version.current) setState({ reviews, error: '', loading: false })
    } catch (cause) {
      if (current === version.current) setState(previous => ({
        ...previous, loading: false, error: cause instanceof Error ? cause.message : 'Reviews could not be loaded.',
      }))
    }
  }, [])
  const invalidate = useCallback(() => { version.current++ }, [])
  useEffect(() => {
    let active = true
    if (isSupabaseMode) void Promise.resolve().then(() => { if (active) return refresh() })
    const sync = (event: StorageEvent) => { if (!isSupabaseMode && isReviewStorageEvent(event)) void refresh() }
    const update = () => { void refresh() }
    window.addEventListener('storage', sync)
    window.addEventListener('focus', update)
    window.addEventListener('cadence:reviews-updated', update)
    return () => {
      active = false
      invalidate()
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', update)
      window.removeEventListener('cadence:reviews-updated', update)
    }
  }, [refresh, invalidate])
  return { ...state, refresh }
}
