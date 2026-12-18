import { useId } from 'react'
import { monthName, monthShort } from '../../../utils/dates'
import { formatScore, overall, scoreColor } from '../../../utils/reviews'
import type { Review } from '../../reviews/types'

export function TrendChart({ reviews }: { reviews: Review[] }) {
  const titleId = useId()
  const descriptionId = useId()
  const width = 560, height = 180, left = 30, right = 16, top = 16, bottom = 30
  const innerWidth = width - left - right, innerHeight = height - top - bottom
  const x = (index: number) => reviews.length === 1 ? left + innerWidth / 2 : left + index * innerWidth / (reviews.length - 1)
  const y = (value: number) => top + (5 - value) * innerHeight / 4
  const points = reviews.map((review, index) => ({ x: x(index), y: y(overall(review)), value: overall(review), review }))
  const path = points.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ')
  const step = Math.max(1, Math.ceil(points.length / 8))
  return <figure className="trend">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
      <title id={titleId}>Overall score by month</title>
      <desc id={descriptionId}>{reviews.map(review => `${monthName(review.month)}: ${formatScore(overall(review))} out of 5`).join('; ')}</desc>
      {[1,2,3,4,5].map(value => <g key={value}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="grid" /><text x={left - 10} y={y(value) + 4} className="axis" textAnchor="end">{value}</text></g>)}
      {points.length > 1 && <><path d={`${path} L${points[points.length - 1].x},${y(1)} L${points[0].x},${y(1)} Z`} className="area" /><path d={path} className="line" /></>}
      {points.map((point, index) => <g key={point.review.id}>
        {(index % step === 0 || index === points.length - 1) && <text x={point.x} y={height - 8} className="axis" textAnchor="middle">{monthShort(point.review.month)}</text>}
        <circle cx={point.x} cy={point.y} r="5.5" fill={scoreColor(point.value)} stroke="var(--paper)" strokeWidth="2.5"><title>{monthName(point.review.month)}: {formatScore(point.value)}</title></circle>
      </g>)}
    </svg><figcaption>Overall score by month</figcaption>
  </figure>
}
