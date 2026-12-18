import { ScoreBars } from '../../../components/ui/ScoreBars'
import { formatDate, monthName } from '../../../utils/dates'
import { formatScore, overall } from '../../../utils/reviews'
import type { Review } from '../../reviews/types'
export function ReviewHistory({ reviews, firstName }: { reviews: Review[]; firstName: string }) {
  return <aside className="history-side" aria-label="Previous check-ins"><h2>Previous check-ins</h2>
    {reviews.length ? reviews.map(review => <article className="hist" key={review.id}>
      <div className="hist-top"><strong>{monthName(review.month)}</strong><span className="person-score"><ScoreBars values={Object.values(review.scores)} /><b>{formatScore(overall(review))}</b></span></div>
      <p className="hist-scores">Quality {review.scores.outputQuality}, attendance {review.scores.attendance}, teamwork {review.scores.teamwork}</p>
      <p className="hist-comment">{review.comment}</p><p className="hist-scores">{formatDate(review.updatedAt)}</p>
    </article>) : <p className="muted">This is {firstName}'s first check-in.</p>}
  </aside>
}
