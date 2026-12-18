type ActionIconProps = {
  action: 'write' | 'check' | 'summary'
}

export function ActionIcon({ action }: ActionIconProps) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {action === 'write' && <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z" />
        <path d="m15 5 3 3" />
      </>}
      {action === 'check' && <>
        <rect x="9" y="2" width="6" height="4" rx="1" />
        <path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3" />
        <path d="m8 14 3 3 5-6" />
      </>}
      {action === 'summary' && <>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </>}
    </svg>
  )
}
