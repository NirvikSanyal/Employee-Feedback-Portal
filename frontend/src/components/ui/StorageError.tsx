import { Button } from './Button'
export function StorageError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="error-screen" role="alert"><h1>Reviews could not be loaded</h1>
    <p>{message}</p><p className="muted">Check your connection and storage settings, then try again.</p>
    <Button onClick={onRetry}>Try again</Button>
  </div>
}
