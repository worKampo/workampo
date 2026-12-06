import { APP_NAME } from '@workampo/i18n'
import { LogoMark } from './logo-mark'

// The name next to the mark carries the meaning.
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-semibold text-text">
      <LogoMark size={36} />
      {APP_NAME}
    </span>
  )
}
