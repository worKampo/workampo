import { type ComponentProps, useContext } from 'react'
import { cx } from '../../../_shared/cx'
import { AppShellIcons } from '../icons/app-shell-icons'
import { PlaceContext } from '../place-context'

// The platform's entry of the sidebar foot, above the account button: a menu about the app, not about the
// person or the company. The rail keeps the icon; the label is then only for assistive technology.
export function AboutButton({
  label,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & { label: string }) {
  const { rail } = useContext(PlaceContext)

  return (
    <button
      type="button"
      className={cx(
        'flex items-center gap-2.5 rounded-lg text-start text-text-2 hover:bg-nav-hover hover:text-text',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        'aria-expanded:bg-nav-hover aria-expanded:text-text',
        rail ? 'size-11 shrink-0 justify-center' : 'h-11 w-full px-2',
        className,
      )}
      {...props}
    >
      {AppShellIcons.about}
      <span className={rail ? 'sr-only' : 'min-w-0 grow truncate text-body'}>{label}</span>
      {!rail && AppShellIcons.chevronUp}
    </button>
  )
}
