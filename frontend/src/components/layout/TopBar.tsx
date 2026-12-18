import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { Avatar } from '../ui/Avatar'
import { Brand } from '../ui/Brand'
import { Button } from '../ui/Button'

export function TopBar({ children }: { children?: ReactNode }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!user) return null
  async function logout() {
    setBusy(true); setError('')
    try { await signOut(); navigate('/', { replace: true }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.') }
    finally { setBusy(false) }
  }
  return <header className="topbar">
    <Brand /><div className="topbar-mid">{children}{error && <p role="alert" className="form-error">{error}</p>}</div>
    <div className="user-chip"><Avatar person={user} />
      <div className="user-meta"><strong>{user.name}</strong><span>{user.title}</span></div>
      <Button variant="ghost" className="btn-sm" busy={busy} onClick={() => void logout()}>Sign out</Button>
    </div>
  </header>
}
