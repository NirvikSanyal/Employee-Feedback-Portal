import { useState } from 'react'
import { TopBar } from '../../../components/layout/TopBar'
import { Avatar } from '../../../components/ui/Avatar'
import { StorageError } from '../../../components/ui/StorageError'
import { Toast } from '../../../components/ui/Toast'
import { useReviews } from '../../../hooks/useReviews'
import { useToast } from '../../../hooks/useToast'
import { submitReview as persistReview } from '../../../services/reviews'
import { isSupabaseMode, storageLabel } from '../../../services/supabase'
import { currentMonth, formatDate, monthName } from '../../../utils/dates'
import { newestFirst } from '../../../utils/reviews'
import { useAuth } from '../../auth/hooks/useAuth'
import { ReviewForm } from '../../reviews/components/ReviewForm'
import type { ReviewDraft, ReviewScores } from '../../reviews/types'
import { ReviewHistory } from '../components/ReviewHistory'
import { TeamOverview } from '../components/TeamOverview'
import { TeamRoster } from '../components/TeamRoster'

export function ManagerDashboardPage() {
  const { user, people } = useAuth()
  const { reviews, error, loading, refresh } = useReviews()
  const { message, notify } = useToast()
  const [month, setMonth] = useState(currentMonth)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [drafts, setDrafts] = useState<Record<string, ReviewDraft>>({})
  const person = people.find(employee => employee.role === 'employee' && employee.id === selectedId)
  const existing = reviews.find(review => review.employeeId === selectedId && review.month === month)
  const key = `${selectedId}|${month}`
  const draft = drafts[key] ?? { scores: existing?.scores ?? { outputQuality: 0, attendance: 0, teamwork: 0 }, notes: '', comment: existing?.comment ?? '' }
  const past = reviews.filter(review => review.employeeId === selectedId && review.month < month).sort(newestFirst).slice(0, 4)
  function select(id: string) { setSelectedId(id); window.scrollTo({ top: 0, behavior: 'instant' }) }
  async function submitReview() {
    if (!person || !user) throw new Error('Select an employee before submitting a review.')
    await persistReview({ employeeId: person.id, managerId: user.id, month, scores: draft.scores as ReviewScores, comment: draft.comment })
    setDrafts(previous => { const next = { ...previous }; delete next[key]; return next })
    await refresh()
    notify(`Review ${existing ? 'updated' : 'submitted'} for ${person.name}`)
  }
  return <>
    <TopBar>
      <label className="month-control">Review month <input type="month" value={month} max={currentMonth()} required onChange={event => {
        const next = event.target.value
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next)) setMonth(next > currentMonth() ? currentMonth() : next)
      }} /></label>
      <span className={`mode-pill ${isSupabaseMode ? '' : 'local'}`}>{storageLabel}</span>
    </TopBar>
    {loading ? <main id="main-content" className="loading" role="status">Loading team check-ins…</main> : error ? <main id="main-content"><StorageError message={error} onRetry={refresh} /></main> :
    <main className="mgr" id="main-content" tabIndex={-1}>
      <TeamRoster month={month} reviews={reviews} selectedId={selectedId} filter={filter} onFilter={setFilter} onSelect={select} />
      <section className="workspace" aria-label={person ? `Review for ${person.name}` : 'Team overview'}>
        {!person ? <TeamOverview month={month} reviews={reviews} onSelect={select} /> : <>
          <button className="link-btn" onClick={() => setSelectedId(null)}>← Team overview</button>
          <div className="ws-head"><Avatar person={person} size="lg" /><div><h1>{person.name}</h1>
            <p>{person.title}. {existing ? `Reviewed for ${monthName(month)} on ${formatDate(existing.updatedAt)}; saving replaces that review.` : `${monthName(month)} check-in.`}</p>
          </div></div>
          <div className="ws-grid">
            <ReviewForm key={key} employeeId={person.id} month={month} name={person.name} draft={draft} onChange={next => setDrafts(previous => ({ ...previous, [key]: next }))} onSave={submitReview} existing={!!existing} />
            <ReviewHistory reviews={past} firstName={person.name.split(' ')[0]} />
          </div>
        </>}
      </section>
    </main>}
    <Toast message={message} />
  </>
}
