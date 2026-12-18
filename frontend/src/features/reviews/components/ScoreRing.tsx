import { formatScore, scoreColor } from '../../../utils/reviews'
export function ScoreRing({ value }: { value: number }) {
  const circumference = 2 * Math.PI * 26
  return <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden="true">
    <circle cx="32" cy="32" r="26" fill="none" stroke="var(--mist)" strokeWidth="6" />
    <circle className="ring-val" cx="32" cy="32" r="26" fill="none" stroke={value ? scoreColor(value) : 'transparent'}
      strokeWidth="6" strokeLinecap="round" strokeDasharray={circumference}
      strokeDashoffset={circumference * (1 - value / 5)} transform="rotate(-90 32 32)" />
    <text x="32" y="37" textAnchor="middle" style={{ fill: 'var(--ink)', font: '700 15px var(--sans)' }}>{value ? formatScore(value) : '–'}</text>
  </svg>
}
