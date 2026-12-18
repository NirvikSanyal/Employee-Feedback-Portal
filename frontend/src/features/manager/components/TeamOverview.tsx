import { AverageBar } from '../../../components/ui/AverageBar'
import { Avatar } from '../../../components/ui/Avatar'
import { dimensions } from '../../../config/reviews'
import { useAuth } from '../../auth/hooks/useAuth'
import { isSupabaseMode } from '../../../services/supabase'
import { monthName } from '../../../utils/dates'
import type { Review } from '../../reviews/types'

export function TeamOverview({ month, reviews, onSelect }: { month: string; reviews: Review[]; onSelect: (id: string) => void }) {
  const { people } = useAuth()
  const employees = people.filter(person => person.role === 'employee')
  const rows = reviews.filter(review => review.month === month)
  const due = employees.filter(person => !rows.some(review => review.employeeId === person.id))
  return <div className="overview">
    <div><h1>{monthName(month)} check-ins</h1>
      <p className="lede">{rows.length ? `${rows.length} done, ${due.length} to go. Pick someone from your team to review them.` : `Nobody has been reviewed for ${monthName(month)} yet. Pick someone from your team to start.`}</p>
    </div>
    {!!rows.length && <section className="ov-block"><h2>Team average this month</h2><div className="avg-bars">
      {dimensions.map(dimension => <AverageBar key={dimension.key} label={dimension.label} value={rows.reduce((sum, row) => sum + row.scores[dimension.key], 0) / rows.length} />)}
    </div></section>}
    {!!due.length && <section className="ov-block"><h2>Still due</h2><div className="chips">
      {due.map(person => <button className="chip" key={person.id} onClick={() => onSelect(person.id)}><Avatar person={person} size="sm" />{person.name}</button>)}
    </div></section>}
    {!isSupabaseMode && <section className="seed"><h2>A little history to start with</h2>
      <p>Three months of sample check-ins are included for Arjun, Ananya and Rohan. Choose one of them to see their previous feedback, or change the review month to explore team averages.</p>
      <p className="mode-note">This is an offline preview. Reviews in your live team workspace are kept separately.</p>
    </section>}
  </div>
}
