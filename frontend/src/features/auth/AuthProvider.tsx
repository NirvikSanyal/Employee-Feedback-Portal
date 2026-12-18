import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mockUsers, demoPasswords } from '../../mocks/users'
import { getSupabase, isSupabaseMode } from '../../services/supabase'
import type { ProfileRow } from '../../types/database'
import { AuthContext } from './authContext'
import type { DemoUser } from './types'

const SESSION_KEY = 'cadence.react.session'
function readDemoSession(): DemoUser | null {
  if (isSupabaseMode) return null
  try {
    const id: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    return mockUsers.find(person => person.id === id) ?? null
  } catch { return null }
}
async function readProfiles(authId: string) {
  const { data, error } = await getSupabase().from('profiles').select('id,auth_user_id,username,name,title,role,manager_id')
  if (error) throw new Error('Team profiles could not be loaded. Check the database setup and access policies.')
  const rows = data as ProfileRow[]
  const self = rows.find(row => row.auth_user_id === authId)
  if (!self) throw new Error('This account has not been linked to a team profile. Run the demo provisioning script.')
  const people: DemoUser[] = rows.map(row => ({
    id: row.id, username: row.username, name: row.name, title: row.title, role: row.role, managerId: row.manager_id,
  }))
  return { user: people.find(person => person.id === self.id)!, people }
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(readDemoSession)
  const [people, setPeople] = useState<DemoUser[]>(isSupabaseMode ? [] : mockUsers)
  const [loading, setLoading] = useState(isSupabaseMode)
  const [error, setError] = useState('')
  const generation = useRef(0)
  useEffect(() => {
    if (!isSupabaseMode) return
    let active = true
    let unsubscribe: (() => void) | undefined
    try {
      const client = getSupabase()
      const subscription = client.auth.onAuthStateChange(event => {
        if (event === 'SIGNED_OUT' && active) {
          generation.current++; setUser(null); setPeople([]); setLoading(false)
        }
      })
      unsubscribe = () => subscription.data.subscription.unsubscribe()
      const version = generation.current
      void (async () => {
        try {
          const { data: session, error: sessionError } = await client.auth.getSession()
          if (sessionError) throw sessionError
          if (!session.session) return
          const { data, error: userError } = await client.auth.getUser()
          if (userError || !data.user) throw new Error('Your session has expired. Sign in again.')
          const result = await readProfiles(data.user.id)
          if (active && generation.current === version) { setUser(result.user); setPeople(result.people) }
        } catch (cause) {
          if (active && generation.current === version) setError(cause instanceof Error ? cause.message : 'Session restoration failed.')
        } finally { if (active && generation.current === version) setLoading(false) }
      })()
    } catch (cause) {
      // Configuration failure is reported asynchronously with the same startup state.
      void Promise.resolve().then(() => {
        if (active) { setError(cause instanceof Error ? cause.message : 'Supabase configuration is invalid.'); setLoading(false) }
      })
    }
    return () => { active = false; unsubscribe?.() }
  }, [])
  async function signIn(username: string, password: string) {
    setError('')
    const normalized = username.trim().toLowerCase()
    if (isSupabaseMode) {
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(normalized)) throw new Error('Enter a valid username.')
      const client = getSupabase()
      const { data, error: authError } = await client.auth.signInWithPassword({ email: `${normalized}@cadence.example.com`, password })
      if (authError || !data.user) throw new Error(authError?.message || 'Sign-in failed.')
      try {
        const result = await readProfiles(data.user.id)
        generation.current++; setUser(result.user); setPeople(result.people); setLoading(false)
        return result.user
      } catch (cause) {
        await client.auth.signOut({ scope: 'local' })
        throw cause
      }
    }
    const person = mockUsers.find(candidate => candidate.username === normalized)
    if (!person || demoPasswords[person.role] !== password) {
      throw new Error("That username and password don't match. Pick a demo account below to fill them in.")
    }
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(person.id)) } catch { /* In-memory login still works. */ }
    setUser(person)
    return person
  }
  async function signOut() {
    if (isSupabaseMode) {
      const { error: signOutError } = await getSupabase().auth.signOut({ scope: 'local' })
      if (signOutError) throw new Error('Sign-out could not be completed. Please try again.')
    } else {
      try { sessionStorage.removeItem(SESSION_KEY) } catch { /* In-memory logout still works. */ }
    }
    generation.current++; setUser(null); setPeople(isSupabaseMode ? [] : mockUsers); setError('')
  }
  return <AuthContext.Provider value={{ user, people, loading, error, signIn, signOut }}>{children}</AuthContext.Provider>
}
