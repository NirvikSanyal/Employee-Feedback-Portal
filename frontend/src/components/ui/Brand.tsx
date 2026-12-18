import { appConfig } from '../../config/app'
export function Brand({ showTagline = false }: { showTagline?: boolean }) {
  return <div className="brand">
    <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
    <span className="brand-copy"><span className="brand-name">{appConfig.name}</span>
      {showTagline && <span className="brand-tagline">Monthly reviews &amp; team growth</span>}
    </span>
  </div>
}
