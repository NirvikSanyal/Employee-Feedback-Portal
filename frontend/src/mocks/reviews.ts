import type { Review, ReviewScore } from '../features/reviews/types'
import { currentMonth, shiftMonth } from '../utils/dates'

const history: { employeeId: string; rows: [ReviewScore, ReviewScore, ReviewScore, string][] }[] = [
  { employeeId: 'e01', rows: [
    [3, 4, 3, 'Solid month on the checkout redesign, though two pull requests needed a second review round for missed edge cases. You were on time for every standup. In sprint planning you tended to work alone; pairing on shared components would help.'],
    [4, 4, 3, 'Fewer review rounds this month and the cart fixes shipped cleanly. Reliable and present as usual. Teamwork is still the growth area: the design hand-off stalled because questions waited until the end of the sprint.'],
    [4, 5, 4, 'Strong delivery on the performance work, and page load times dropped noticeably. You covered on-call when Kabir was out, which the team noticed. You started pairing with Isha on the form library; keep that going.'],
  ] },
  { employeeId: 'e02', rows: [
    [5, 4, 4, 'The onboarding research was excellent: clear findings, and the prototype answered the questions engineering actually had. You missed one client call without notice. Very generous with feedback in design crits.'],
    [4, 3, 5, 'Good work on the settings redesign, though the spec reached engineering late. Several late starts on standup days this month. You mentored the new intern closely and it shows in their work.'],
    [4, 3, 4, 'Specs were on time and well annotated. Late starts happened twice more; let us talk about whether the standup time works for you. Collaboration with the frontend team was smooth.'],
  ] },
  { employeeId: 'e03', rows: [
    [2, 5, 3, 'Regression testing missed two issues that reached production, both in areas listed in the test plan. You are dependable and always available. Bug reports need clearer reproduction steps so developers do not have to follow up.'],
    [3, 5, 3, 'Better coverage this month, with no escaped defects from the payments release. Still the most consistent attendance on the team. Try joining sprint review to flag risks earlier instead of in ticket comments.'],
    [3, 5, 4, 'Test plans now include edge cases from support tickets, which is a good habit. Reliable as ever. You ran the bug bash with design and people found it useful. Next, start automating the smoke suite.'],
  ] },
]

export function createSampleReviews(): Review[] {
  return history.flatMap(({ employeeId, rows }) => rows.map(([outputQuality, attendance, teamwork, comment], index) => {
    const month = shiftMonth(currentMonth(), index - 3)
    const timestamp = `${month}-28T10:00:00Z`
    return {
      id: `sample-${employeeId}-${month}`, employeeId, managerId: 'm01', month,
      scores: { outputQuality, attendance, teamwork }, comment,
      createdAt: timestamp, updatedAt: timestamp,
    }
  }))
}
