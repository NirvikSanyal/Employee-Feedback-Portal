import type { DemoUser } from '../features/auth/types'

export const manager: DemoUser = {
  id: 'm01', name: 'Priya Raman', title: 'Engineering Manager', username: 'priya', role: 'manager',
}

const team = [
  ['e01', 'Arjun Mehta', 'Frontend Engineer'], ['e02', 'Ananya Iyer', 'Product Designer'],
  ['e03', 'Rohan Das', 'QA Analyst'], ['e04', 'Meera Kapoor', 'Backend Engineer'],
  ['e05', 'Kabir Sen', 'DevOps Engineer'], ['e06', 'Isha Banerjee', 'Frontend Engineer'],
  ['e07', 'Vikram Rao', 'Data Analyst'], ['e08', 'Sana Qureshi', 'Backend Engineer'],
  ['e09', 'Dev Malhotra', 'Mobile Engineer'], ['e10', 'Tara Fernandes', 'Content Designer'],
  ['e11', 'Nikhil Bose', 'Backend Engineer'], ['e12', 'Zoya Khan', 'Product Analyst'],
  ['e13', 'Aditya Nair', 'Mobile Engineer'], ['e14', 'Riya Ghosh', 'QA Engineer'],
  ['e15', 'Karan Gill', 'Site Reliability Engineer'], ['e16', 'Neha Pillai', 'UX Researcher'],
  ['e17', 'Samir Joshi', 'Full Stack Engineer'], ['e18', 'Lakshmi Menon', 'Technical Writer'],
  ['e19', 'Farhan Ali', 'Security Engineer'], ['e20', 'Diya Chatterjee', 'Support Engineer'],
]

export const employees: DemoUser[] = team.map(([id, name, title]) => ({
  id, name, title, username: name.split(' ')[0].toLowerCase(), role: 'employee', managerId: 'm01',
}))
export const mockUsers = [manager, ...employees]
export const demoPasswords = { manager: 'manager123', employee: 'employee123' } as const
