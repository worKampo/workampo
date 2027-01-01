import type { ReactNode } from 'react'
import { LogoMark } from '../../brand/logo-mark/logo-mark'

// The same markup lives as static HTML in each app's index.html (apps/web, apps/bo), so its styles are the app-loader
// classes in styles.css. `name` goes under the logo: the backoffice says there that it is not the app.
export function AppLoader({ label, name }: { label: string; name?: ReactNode }) {
  return (
    <div className="app-loader" role="status" aria-label={label}>
      <LogoMark size={96} />
      {name}
      <span className="app-loader-bar" aria-hidden="true" />
    </div>
  )
}
