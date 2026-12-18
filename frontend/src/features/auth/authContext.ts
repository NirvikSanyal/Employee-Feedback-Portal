import { createContext } from 'react'
import type { DemoUser } from './types'
export const AuthContext = createContext<{
  user: DemoUser | null; people: DemoUser[]; loading: boolean; error: string
  signIn: (username: string, password: string) => Promise<DemoUser>
  signOut: () => Promise<void>
} | null>(null)
