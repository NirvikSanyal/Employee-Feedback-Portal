export type ReviewScore = 1 | 2 | 3 | 4 | 5
export type DimensionKey = 'outputQuality' | 'attendance' | 'teamwork'
export type ReviewScores = Record<DimensionKey, ReviewScore>
export type DraftScores = Record<DimensionKey, ReviewScore | 0>

export type Review = {
  id: string
  employeeId: string
  managerId: string
  month: string
  scores: ReviewScores
  comment: string
  createdAt: string
  updatedAt: string
}

export type ReviewDraft = {
  scores: DraftScores
  notes: string
  comment: string
}

export type ReviewInput = Omit<Review, 'id' | 'createdAt' | 'updatedAt'>
