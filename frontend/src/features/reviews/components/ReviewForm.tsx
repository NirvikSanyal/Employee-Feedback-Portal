import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { ActionIcon } from '../../../components/ui/ActionIcon'
import { dimensions, scoreLabels } from '../../../config/reviews'
import { checkFeedback, draftComment, type AssistantCheck } from '../../../services/assistant'
import { isSupabaseMode, storageLabel } from '../../../services/supabase'
import { formatScore, roundedScore } from '../../../utils/reviews'
import type { ReviewDraft } from '../types'
import { ScoreRing } from './ScoreRing'
import { ScoreScale } from './ScoreScale'

export function ReviewForm({ employeeId, month, name, draft, onChange, onSave, existing }: {
  employeeId: string; month: string
  name: string; draft: ReviewDraft; onChange: (draft: ReviewDraft) => void
  onSave: () => Promise<void>; existing: boolean
}) {
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState('warn')
  const [busy, setBusy] = useState<'draft' | 'check' | 'save' | null>(null)
  const [check, setCheck] = useState<AssistantCheck | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const values = Object.values(draft.scores)
  const allScored = values.every(Boolean)
  const average = allScored ? values.reduce<number>((sum, value) => sum + value, 0) / 3 : 0
  const words = draft.comment.trim().split(/\s+/).filter(Boolean).length
  function update(next: ReviewDraft) {
    onChange(next); setCheck(null); setMessage(''); setConfirmReplace(false)
  }
  function inform(text: string, level = 'warn') { setMessage(text); setKind(level); setCheck(null) }
  async function writeDraft(replace = false) {
    if (!allScored) return inform('Score all three areas first, so the comment can explain them.')
    if (draft.notes.trim().length < 10) return inform('Add a few rough notes first. The assistant only uses the notes and scores you provide.')
    if (draft.comment.trim() && !replace) { setConfirmReplace(true); return }
    setConfirmReplace(false); setBusy('draft')
    try {
      const comment = await draftComment(employeeId, month, draft)
      onChange({ ...draft, comment })
      inform(isSupabaseMode ? 'Draft added by Gemini. Read it carefully and edit anything that does not match your observations.' : 'Demo draft added from your notes and score labels. No AI service was called. Read and edit it before submitting.', 'ok')
    } catch (cause) { inform(cause instanceof Error ? cause.message : 'The draft could not be created. Your text has been kept.', 'error') }
    finally { setBusy(null) }
  }
  async function checkComment() {
    if (!allScored) return inform('Score all three areas first, so the check can compare them with your comment.')
    if (draft.comment.trim().length < 20) return inform('Write a comment of at least 20 characters, then check it.')
    setBusy('check'); setMessage('')
    try { setCheck(await checkFeedback(employeeId, month, draft)) }
    catch (cause) { inform(cause instanceof Error ? cause.message : 'The comment check could not be completed.', 'error') }
    finally { setBusy(null) }
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!allScored) return inform('Add a score for all three areas before submitting.')
    if (draft.comment.trim().length < 20) return inform('Write a comment of at least 20 characters so the scores have context.')
    setBusy('save')
    try { await onSave(); inform(`${storageLabel}.`, 'ok') }
    catch (cause) { inform(cause instanceof Error ? cause.message : 'The review could not be saved.', 'error') }
    finally { setBusy(null) }
  }
  return <form className="review" onSubmit={submit} noValidate>
    <div className="dims">
      {dimensions.map(dimension => <ScoreScale key={dimension.key} dimension={dimension.key} label={dimension.label} hint={dimension.hint} disabled={!!busy}
        value={draft.scores[dimension.key]} onChange={value => update({ ...draft, scores: { ...draft.scores, [dimension.key]: value } })} />)}
      <div className="dims-foot"><ScoreRing value={average} /><div>
        <strong>{allScored ? `${formatScore(average)} overall: ${scoreLabels[roundedScore(average)].toLowerCase()}` : `${values.filter(Boolean).length} of 3 areas scored`}</strong>
        <span>Overall is the average of the three scores.</span>
      </div></div>
    </div>
    <div className="compose">
      <label htmlFor="notes">Your rough notes<small>Bullet points are fine. The assistant uses these notes and the scores. Notes are not included in the submitted review.</small></label>
      <textarea id="notes" rows={3} maxLength={5000} value={draft.notes} disabled={!!busy} onChange={event => update({ ...draft, notes: event.target.value })}
        placeholder={'- shipped search filters a week early\n- late to two standups\n- helped Kabir debug the deploy'} />
      <div className="compose-row">
        <Button variant="ai" busy={busy === 'draft'} disabled={!!busy} onClick={() => void writeDraft()}><ActionIcon action="write" /><span>{busy === 'draft' ? 'Writing draft…' : 'Write comment from notes'}</span></Button>
        <span className="hint">{isSupabaseMode ? 'Gemini draft · editable by you' : 'Demo preview · editable by you'}</span>
      </div>
      {confirmReplace && <div className="replace-confirm" role="group" aria-label="Replace current comment">
        <p>Replace the current comment with {isSupabaseMode ? 'an assistant' : 'a demo'} draft?</p>
        <div className="actions"><Button variant="ghost" className="btn-sm" onClick={() => setConfirmReplace(false)}>Keep my comment</Button>
          <Button className="btn-sm" onClick={() => void writeDraft(true)}>Replace comment</Button></div>
      </div>}
      <label htmlFor="comment">Comment to {name.split(' ')[0]}</label>
      <textarea id="comment" rows={6} maxLength={5000} value={draft.comment} disabled={!!busy}
        onChange={event => update({ ...draft, comment: event.target.value })}
        placeholder="What went well, what to work on, and one focus for next month." aria-describedby="comment-count" />
      <div className="compose-row">
        <span className="count" id="comment-count">{words ? `${words} words` : 'No comment yet'}</span>
        <div className="actions">
          <Button variant="ghost" busy={busy === 'check'} disabled={!!busy} onClick={() => void checkComment()}><ActionIcon action="check" /><span>{busy === 'check' ? 'Checking feedback…' : 'Check before sending'}</span></Button>
          <Button type="submit" busy={busy === 'save'} disabled={!!busy}>{busy === 'save' ? 'Saving review…' : existing ? 'Update review' : 'Submit review'}</Button>
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {message && <p className={`ai-note ${kind}`} role={kind === 'error' ? 'alert' : undefined}>{message}</p>}
        {check && <div className={`ai-result ai-${check.alignment || (check.issues.length ? 'partial' : 'aligned')}`}>
          <div><strong>{isSupabaseMode ? 'Feedback check complete' : 'Preview checks complete'}</strong><p>{check.summary || (check.issues.length ? 'A few things to consider before sending.' : 'No issues found by the basic demo rules. Review the comment yourself before sending.')}</p></div>
          {!!check.issues.length && <ul className="issues">{check.issues.map((issue, index) => <li key={index}><span className="issue-kind">{issue.kind}</span><p>{issue.note}</p><p className="fix">Try: {issue.fix}</p></li>)}</ul>}
          <p className="ai-fine">{isSupabaseMode ? 'Suggestions from Gemini, not a guarantee of correctness or fairness. You decide what to send.' : 'Demo rules only. This preview does not evaluate fairness, bias, tone or semantic score alignment. The AI service will be connected later.'}</p>
        </div>}
      </div>
    </div>
  </form>
}
