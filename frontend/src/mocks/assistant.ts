import { dimensions } from '../config/reviews'
import { scoreLabels } from '../config/reviews'
import { monthName } from '../utils/dates'
import { formatScore, newestFirst, overall, roundedScore } from '../utils/reviews'
import type { Review, ReviewDraft } from '../features/reviews/types'

export type FeedbackCheck = {
  issues: { kind: string; note: string; fix: string }[]
}
export type GrowthSummary = {
  trend: string
  headline: string
  strengths: string[]
  focus: { area: string; why: string; action: string }[]
}

// Client-side previews only. No network request, model, or semantic AI evaluation.
const pause = () => new Promise<void>(resolve => setTimeout(resolve, 350))

export async function previewDraft(draft: ReviewDraft) {
  await pause()
  const notes = draft.notes.split(/\n+/).map(line => line.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean)
  const observations = notes.map(line => /[.!?]$/.test(line) ? line : `${line}.`).join(' ')
  const scores = dimensions.map(dimension => `${dimension.label.toLowerCase()}: ${scoreLabels[roundedScore(draft.scores[dimension.key])].toLowerCase()}`).join('; ')
  return `${observations}\n\nThis month's scores reflect ${scores}. For next month, agree one concrete focus together.`
}

export async function previewCheck(draft: ReviewDraft): Promise<FeedbackCheck> {
  await pause()
  const issues: FeedbackCheck['issues'] = []
  if (!/next|focus|try|continue|keep|start|improve/i.test(draft.comment)) issues.push({
    kind: 'Next step', note: 'The preview did not find an explicit next step.',
    fix: 'Add one achievable action to focus on next month.',
  })
  if (draft.comment.trim().split(/\s+/).length < 35) issues.push({
    kind: 'More context', note: 'This comment is short. Consider whether it explains the scores with concrete observations.',
    fix: 'Include a specific example of the work or behaviour behind the scores.',
  })
  for (const dimension of dimensions) {
    const score = draft.scores[dimension.key]
    const keywords = { outputQuality: /quality|work|deliver|ship|review|test|spec/i, attendance: /attend|late|time|standup|reliab|present|available/i, teamwork: /team|collab|help|pair|communicat|mentor/i }
    if ((score <= 2 || score === 5) && !keywords[dimension.key].test(draft.comment)) issues.push({
      kind: 'Score context', note: `${dimension.label} has a score of ${score}; the preview did not find words explaining that area.`,
      fix: `Explain the ${dimension.label.toLowerCase()} score with an observation.`,
    })
  }
  return { issues: issues.slice(0, 5) }
}

export async function previewGrowth(reviews: Review[]): Promise<GrowthSummary> {
  await pause()
  const rows = [...reviews].sort(newestFirst)
  const latest = rows[0]
  if (!latest) throw new Error('A check-in is needed before a summary can be previewed.')
  const averages = dimensions.map(dimension => ({
    ...dimension, value: rows.reduce((sum, row) => sum + row.scores[dimension.key], 0) / rows.length,
  })).sort((a, b) => b.value - a.value)
  const change = rows.length > 1 ? overall(latest) - overall(rows[1]) : 0
  const weakest = averages[averages.length - 1]
  return {
    trend: rows.length < 2 ? 'First check-in' : change > 0.05 ? 'Trending up' : change < -0.05 ? 'Trending down' : 'Holding steady',
    headline: `Your latest overall score is ${formatScore(overall(latest))} for ${monthName(latest.month)}.${rows.length === 1 ? ' Patterns will be clearer after a few more months.' : ` This preview covers ${rows.length} check-ins.`}`,
    strengths: averages.slice(0, 2).map(dimension => `${dimension.label} averages ${formatScore(dimension.value)} out of 5.`),
    focus: [{
      area: weakest.label,
      why: `This is your lowest average area at ${formatScore(weakest.value)} out of 5.`,
      action: 'Read the related manager feedback and agree one specific action for your next check-in.',
    }],
  }
}
