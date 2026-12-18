export type ProfileRow = {
  id: string; auth_user_id: string | null; username: string; name: string; title: string
  role: 'manager' | 'employee'; manager_id: string | null
}
export type ReviewRow = {
  id: string; employee_id: string; manager_id: string; review_month: string
  output_quality: 1 | 2 | 3 | 4 | 5; attendance: 1 | 2 | 3 | 4 | 5; teamwork: 1 | 2 | 3 | 4 | 5
  comment: string; created_at: string; updated_at: string
}
