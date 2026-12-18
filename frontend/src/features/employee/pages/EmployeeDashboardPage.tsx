import { TopBar } from '../../../components/layout/TopBar'
import { AverageBar } from '../../../components/ui/AverageBar'
import { StorageError } from '../../../components/ui/StorageError'
import { dimensions, scoreLabels } from '../../../config/reviews'
import { useReviews } from '../../../hooks/useReviews'
import { isSupabaseMode, storageLabel } from '../../../services/supabase'
import { monthName, monthShort } from '../../../utils/dates'
import { formatScore, newestFirst, overall, roundedScore, scoreColor } from '../../../utils/reviews'
import { useAuth } from '../../auth/hooks/useAuth'
import { GrowthSummaryCard } from '../../insights/components/GrowthSummaryCard'
import { ReviewTimeline } from '../../reviews/components/ReviewTimeline'
import { TrendChart } from '../components/TrendChart'

export function EmployeeDashboardPage() {
  const { user, people } = useAuth()
  const { reviews, error, loading, refresh } = useReviews()
  if (!user) return null
  const manager = people.find(person => person.id === user.managerId) ?? { name: 'your manager' }
  const rows = reviews.filter(review => review.employeeId === user.id).sort(newestFirst)
  const [latest, previous] = rows
  const change = latest && previous ? Math.round((overall(latest) - overall(previous)) * 10) / 10 : 0
  const signature = rows.map(review => `${review.id}:${review.updatedAt}`).join('|')
  return <>
    <TopBar><span className={`mode-pill ${isSupabaseMode ? '' : 'local'}`}>{storageLabel}</span></TopBar>
    <main className="emp" id="main-content" tabIndex={-1}>
      {loading ? <p className="loading" role="status">Loading your check-ins…</p> : error ? <StorageError message={error} onRetry={refresh} /> : !latest ?
        <section className="emp-empty"><h1>{user.name}</h1><p className="muted">{user.title}</p>
          <h2 className="empty-title">No check-ins yet</h2><p className="muted">When {manager.name} submits your first monthly review, your scores and feedback will show up here.</p>
        </section> : <>
        <section className="emp-hero">
          <div><h1>{user.name}</h1><p className="muted">{user.title}, reports to {manager.name}</p>
            <div className="latest"><strong className="latest-num" style={{ color: scoreColor(overall(latest)) }}>{formatScore(overall(latest))}</strong>
              <div><strong>{scoreLabels[roundedScore(overall(latest))]}</strong><span>Overall for {monthName(latest.month)}</span>
                {previous && <span className={`delta ${change > 0 ? 'up' : change < 0 ? 'down' : 'flat'}`}>{change > 0 ? `Up ${formatScore(change)} from` : change < 0 ? `Down ${formatScore(Math.abs(change))} from` : 'Same as'} {monthShort(previous.month)}</span>}
              </div>
            </div>
          </div>
          <TrendChart reviews={[...rows].reverse()} />
        </section>
        <div className="emp-grid">
          <ReviewTimeline reviews={rows} />
          <aside className="side">
            <GrowthSummaryCard key={signature} reviews={rows} />
            <section className="avg-card"><h2>Averages over {rows.length} month{rows.length === 1 ? '' : 's'}</h2>
              <div className="avg-bars">{dimensions.map(dimension => <AverageBar key={dimension.key} label={dimension.label}
                value={rows.reduce((sum, row) => sum + row.scores[dimension.key], 0) / rows.length} />)}</div>
            </section>
          </aside>
        </div>
      </>}
    </main>
  </>
}
