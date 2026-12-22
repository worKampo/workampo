import { APP_NAME } from '@workampo/i18n'
import { LogoMark } from '../logo-mark/logo-mark'

// The name next to the mark carries the meaning.
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg text-text-1 sm:gap-3 sm:text-xl [&>svg]:size-7.5 sm:[&>svg]:size-9">
      <LogoMark size={36} />
      <span>
        <span className="font-normal">{APP_NAME.slice(0, 3)}</span>
        <span className="font-semibold">{APP_NAME.slice(3)}</span>
      </span>
    </span>
  )
}
