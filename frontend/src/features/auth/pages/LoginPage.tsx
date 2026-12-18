import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Avatar } from '../../../components/ui/Avatar'
import { Brand } from '../../../components/ui/Brand'
import { Button } from '../../../components/ui/Button'
import { ScoreBars } from '../../../components/ui/ScoreBars'
import { appConfig } from '../../../config/app'
import { demoPasswords, employees, manager } from '../../../mocks/users'
import { isSupabaseMode } from '../../../services/supabase'
import type { CustomStyle } from '../../../utils/reviews'
import { useAuth } from '../hooks/useAuth'
import type { DemoUser } from '../types'

const rail = [[3,3,2],[3,4,3],[4,3,3],[3,4,4],[4,4,3],[4,5,4],[3,4,4],[4,4,5],[5,4,4],[4,5,4],[5,4,5],[5,5,4]]

export function LoginPage() {
  const { user, signIn, loading, error: sessionError } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [accountSearch, setAccountSearch] = useState('')
  const accountQuery = accountSearch.trim().toLowerCase()
  const accounts = [manager, ...employees].filter(person =>
    `${person.name} ${person.username} ${person.title} ${person.role}`.toLowerCase().includes(accountQuery))
  const submitButton = useRef<HTMLButtonElement>(null)
  if (loading) return <main id="main-content" className="loading" role="status">Restoring your session…</main>
  if (user) return <Navigate to={`/${user.role}`} replace />
  function fillDemo(person: DemoUser) {
    setUsername(person.username); setPassword(demoPasswords[person.role]); setError('')
    submitButton.current?.focus()
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try { const person = await signIn(username, password); navigate(`/${person.role}`, { replace: true }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-in failed.') }
    finally { setBusy(false) }
  }
  return <main className="login" id="main-content" tabIndex={-1}>
    <section className="login-brand">
      <Brand showTagline />
      <div className="login-intro">
        <img className="login-illustration" src="/images/employee-feedback.png" width={1672} height={941} fetchPriority="high" alt="A manager and employee discussing three performance scores, with a monthly calendar and a progress chart." />
        <div className="login-copy">
          <h1>Better feedback.<br />Stronger teams.</h1>
          <p>Managers review output quality, attendance, and teamwork each month, then share clear feedback.</p>
          <p>Employees follow their progress and find practical ways to grow, one check-in at a time.</p>
        </div>
      </div>
      <div className="rail" aria-hidden="true">{rail.map((values, index) =>
        <div className="rail-col" key={index} style={{ '--d': index } as CustomStyle}>
          <ScoreBars values={values} height={92} width={7} decorative /><span>{'JFMAMJJASOND'[index]}</span>
        </div>)}
      </div>
    </section>
    <section className="login-panel" aria-labelledby="login-title">
      <form className="login-form" onSubmit={submit} noValidate>
        <h2 id="login-title">Sign in to {appConfig.name}</h2>
        <label className="field">Username<input name="username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined} /></label>
        <label className="field">Password<input name="password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined} /></label>
        {(error || sessionError) && <p className="form-error" id="login-error" role="alert">{error || sessionError}</p>}
        <button className="btn btn-primary btn-block" ref={submitButton} type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="demo">
        <h3>Try a demo account</h3>
        <p>The manager signs in as priya with manager123. Each of the 20 employees signs in with their first name and employee123.</p>
        <label className="field">Find a demo account<input type="search" value={accountSearch} onChange={event => setAccountSearch(event.target.value)} placeholder="Search name, username or role" /></label>
        <div className="demo-list" role="region" aria-label="Demo accounts" tabIndex={0} data-lenis-prevent>{accounts.map(person =>
          <Button key={person.id} variant="ghost" className="demo-btn" onClick={() => fillDemo(person)}>
            <Avatar person={person} size="sm" /><span>{person.name}<small>{person.role === 'manager' ? 'Manager' : person.title}</small></span>
          </Button>)}</div>
        {!accounts.length && <p role="status">No accounts match your search.</p>}
      </div>
      <p className="mode-note">{isSupabaseMode ? 'Connected to your team workspace. Reviews are stored in Supabase. Assistant features use Gemini when configured.' : 'Frontend demo. Reviews stay in this browser, with sample history for Arjun, Ananya and Rohan. Assistant actions show labelled previews until the AI service is connected.'}</p>
    </section>
  </main>
}
