import { BackofficeName } from '../../../brand/backoffice-name/backoffice-name'
import { LogoMark } from '../../../brand/logo-mark/logo-mark'

// The backoffice in the topbar, where the app has the company.
export function TopbarBackoffice({ label }: { label: string }) {
  return (
    <span className="flex min-w-0 grow items-center gap-2">
      <LogoMark size={32} />
      <BackofficeName label={label} />
    </span>
  )
}
