import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'ai'
  busy?: boolean
}
export function Button({ className = '', type = 'button', variant = 'primary', busy, disabled, children, ...props }: ButtonProps) {
  return (
    <button type={type} className={`btn btn-${variant} ${className}`.trim()} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy && <span className="spinner" aria-hidden="true" />}{children}
    </button>
  )
}
