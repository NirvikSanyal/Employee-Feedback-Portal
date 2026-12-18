import type { DemoUser } from '../../features/auth/types'

const tints = [
  ['#E2EDE6', '#1E4A3D'], ['#FBEFD9', '#7A4C0F'], ['#E3E9F4', '#2E4A7A'],
  ['#F3E2E8', '#7A2E4A'], ['#E8E5F3', '#4A3E7A'],
]
export function Avatar({ person, size = '' }: { person: Pick<DemoUser, 'name'>; size?: '' | 'sm' | 'lg' }) {
  const sum = [...person.name].reduce((total, letter) => total + letter.charCodeAt(0), 0)
  const [background, color] = tints[sum % tints.length]
  return <span className={`avatar ${size}`} style={{ background, color }} aria-hidden="true">
    {person.name.split(' ').map(word => word[0]).join('').slice(0, 2)}
  </span>
}
