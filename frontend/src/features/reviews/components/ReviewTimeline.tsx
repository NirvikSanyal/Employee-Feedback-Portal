import { dimensions, scoreLabels } from '../../../config/reviews'
import { useAuth } from '../../auth/hooks/useAuth'
import { formatDate, monthName } from '../../../utils/dates'
import { formatScore, overall, roundedScore, scoreStyle } from '../../../utils/reviews'
import type { Review } from '../types'

export function ReviewTimeline({ reviews }: { reviews: Review[] }) {
  const { people } = useAuth()
  return <section className="timeline" aria-labelledby="timeline-title">
    <h2 className="section-title" id="timeline-title">Every check-in</h2>
    <ol>{reviews.map(review => {
      const value = overall(review)
      return <li className="entry" key={review.id} style={scoreStyle(value)}>
        <span className="entry-dot" aria-hidden="true" />
        <article className="entry-card">
          <header className="entry-head"><h3>{monthName(review.month)}</h3><span className="score-badge" title={scoreLabels[roundedScore(value)]} aria-label={`Overall score ${formatScore(value)} out of 5`}>{formatScore(value)}</span></header>
          <div className="meters">{dimensions.map(dimension => <div className="meter" key={dimension.key} style={scoreStyle(review.scores[dimension.key])}>
            <span>{dimension.label}</span><span className="segs" role="img" aria-label={`${dimension.label}: ${review.scores[dimension.key]} out of 5`}>
              {[1,2,3,4,5].map(score => <i key={score} className={score <= review.scores[dimension.key] ? 'on' : ''} />)}
            </span><b>{review.scores[dimension.key]}</b>
          </div>)}</div>
          <blockquote className="feedback">{review.comment}</blockquote>
          <footer className="entry-foot">From {people.find(person => person.id === review.managerId)?.name ?? 'your manager'}, {formatDate(review.updatedAt)}</footer>
        </article>
      </li>
    })}</ol>
  </section>
}
