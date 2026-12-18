export type UserRole = 'manager' | 'employee'
export type DemoUser = {
  id: string; name: string; title: string; username: string; role: UserRole
  managerId?: string | null
}
