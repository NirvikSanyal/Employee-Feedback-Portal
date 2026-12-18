import { scoreColor, type CustomStyle } from '../../utils/reviews'
export function ScoreBars({ values, height = 18, width = 4, decorative = false }: {
  values: number[]; height?: number; width?: number; decorative?: boolean
}) {
  return <span className="tri" style={{ '--h': `${height}px`, '--w': `${width}px` } as CustomStyle} aria-hidden="true">
    {values.map((value, index) => <i key={index} style={{
      height: `${value * 20}%`,
      background: decorative ? value >= 5 ? 'var(--marigold)' : `rgba(232,240,234,${0.16 + value * 0.1})` : scoreColor(value),
    }} />)}
  </span>
}
