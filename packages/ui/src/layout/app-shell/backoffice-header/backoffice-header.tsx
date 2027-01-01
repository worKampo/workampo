import { useContext } from 'react'
import { BackofficeName } from '../../../brand/backoffice-name/backoffice-name'
import { LogoMark } from '../../../brand/logo-mark/logo-mark'
import { PlaceContext } from '../app-shell.place-context'

// The top of the backoffice's menu, where the app has the company: the logo, the name with «BO» and the person's role
// in the team. Nothing to open: there is only one backoffice. The rail shows the logo alone.
export function BackofficeHeader({ label, role }: { label: string; role?: string | undefined }) {
  const { rail } = useContext(PlaceContext)

  return (
    <div
      className={
        rail
          ? 'flex h-11 w-12 items-center justify-center'
          : 'flex h-11 min-w-0 items-center gap-3 px-2'
      }
    >
      <LogoMark size={32} />
      <span className={rail ? 'sr-only' : 'flex min-w-0 grow flex-col'}>
        <BackofficeName label={label} />
        {role && <span className="truncate text-xs text-text-2">{role}</span>}
      </span>
    </div>
  )
}
