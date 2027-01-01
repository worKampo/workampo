import { Wordmark } from '../_shared/wordmark'
import { LogoMark } from '../logo-mark/logo-mark'

// The name next to the mark carries the meaning.
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg text-text-1 sm:gap-3 sm:text-xl [&>svg]:size-7.5 sm:[&>svg]:size-9">
      <LogoMark size={36} />
      <Wordmark />
    </span>
  )
}
