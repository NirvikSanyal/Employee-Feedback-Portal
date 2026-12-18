export type Action = 'draft-comment' | 'check-feedback' | 'growth-summary'
export type Role = 'manager' | 'employee'
export type Scores = { outputQuality: number; attendance: number; teamwork: number }
export type Profile = { id: string; auth_user_id: string; username: string; name: string; title: string; role: Role; manager_id: string | null }
export type ReviewRecord = {
  id: string; employee_id: string; manager_id: string; review_month: string
  output_quality: number; attendance: number; teamwork: number; comment: string
  created_at: string; updated_at: string
}
export type ManagerInput = { employeeId: string; month: string; scores: Scores; notes?: string; comment?: string }
export type FeedbackIssue = { kind: string; quote: string; note: string; fix: string }
export type FeedbackResult = { alignment: 'aligned' | 'partial' | 'mismatch'; summary: string; issues: FeedbackIssue[] }
export type GrowthResult = {
  trend: 'improving' | 'steady' | 'declining' | 'mixed'; headline: string; strengths: string[]
  focus: { area: string; why: string; action: string; months: string[] }[]
  themes: string[]; referenceMonths: string[]
}
export type Runtime = { env: (key: string) => string | undefined; fetch: typeof fetch; now: () => Date }
export type Session = { profile: Profile; baseUrl: string; headers: Record<string, string> }
export type JsonSchema = Record<string, unknown>
