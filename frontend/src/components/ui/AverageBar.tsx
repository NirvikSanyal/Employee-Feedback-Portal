import { formatScore, scoreColor } from '../../utils/reviews'
export function AverageBar({ label, value }: { label: string; value: number }) {
  return <div className="avg"><span>{label}</span>
    <div className="avg-track"><i style={{ width: `${value / 5 * 100}%`, background: scoreColor(value) }} /></div>
    <b>{formatScore(value)}</b>
  </div>
}
