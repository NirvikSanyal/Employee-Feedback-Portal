import { Link } from 'react-router-dom'
import { Brand } from '../components/ui/Brand'
import { appConfig } from '../config/app'
export function NotFoundPage() {
  return <main id="main-content" className="error-screen" tabIndex={-1}>
    <Brand /><h1>Page not found</h1><p>This page does not exist.</p><Link to="/">Return to {appConfig.name}</Link>
  </main>
}
