import { Avatar } from '../../../components/ui/Avatar'
import { ScoreBars } from '../../../components/ui/ScoreBars'
import { useAuth } from '../../auth/hooks/useAuth'
import { monthName } from '../../../utils/dates'
import { formatScore, overall } from '../../../utils/reviews'
import type { Review } from '../../reviews/types'

export function TeamRoster({ month, reviews, selectedId, filter, onFilter, onSelect }: {
  month: string; reviews: Review[]; selectedId: string | null; filter: string
  onFilter: (filter: string) => void; onSelect: (id: string) => void
}) {
  const { people } = useAuth()
  const employees = people.filter(person => person.role === 'employee')
  const current = reviews.filter(review => review.month === month)
  const byEmployee = new Map(current.map(review => [review.employeeId, review]))
  const query = filter.trim().toLowerCase()
  const filtered = employees.filter(person => `${person.name} ${person.title}`.toLowerCase().includes(query))
    .sort((a, b) => Number(byEmployee.has(a.id)) - Number(byEmployee.has(b.id)))
  return <aside className="roster" aria-label="Your team">
    <div className="roster-head">
      <div className="roster-title"><h2>Your team</h2><span>{current.length}/{employees.length}</span></div>
      <div className="progress" role="progressbar" aria-label={`Reviews done for ${monthName(month)}`} aria-valuenow={current.length} aria-valuemin={0} aria-valuemax={employees.length}><span style={{ width: `${current.length / employees.length * 100}%` }} /></div>
      <p className="roster-sub">{current.length === employees.length ? `Everyone has a ${monthName(month)} check-in.` : `${employees.length - current.length} still due for ${monthName(month)}`}</p>
      <input type="search" placeholder="Search by name or role" aria-label="Search your team" value={filter} onChange={event => onFilter(event.target.value)} />
    </div>
    <ul className="roster-list">
      {!filtered.length && <li className="roster-empty">No one matches "{filter}".</li>}
      {filtered.map(person => {
        const review = byEmployee.get(person.id)
        return <li key={person.id}><button className="person" onClick={() => onSelect(person.id)} aria-current={selectedId === person.id ? 'true' : undefined}>
          <Avatar person={person} /><span className="person-text"><span className="person-name">{person.name}</span><span className="person-title">{person.title}</span></span>
          {review ? <span className="person-score"><ScoreBars values={Object.values(review.scores)} /><b>{formatScore(overall(review))}</b></span> : <span className="due">Due</span>}
        </button></li>
      })}
    </ul>
  </aside>
}
