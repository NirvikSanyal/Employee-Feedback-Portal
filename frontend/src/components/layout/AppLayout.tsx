import { usePageMotion } from '../../hooks/usePageMotion'
import { Outlet } from 'react-router-dom'
export function AppLayout() {
  usePageMotion()
  return <><a className="skip-link" href="#main-content">Skip to content</a><Outlet /></>
}
