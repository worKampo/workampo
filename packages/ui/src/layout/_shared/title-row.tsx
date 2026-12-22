import { type ReactNode, useContext } from 'react'
import { cx } from '../../_shared/cx'
import { buttonClassName } from '../../actions/button/button'
import { CopyButton } from '../../actions/copy-button/copy-button'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'
import { LayoutIcons } from '../layout-icons'
import { TitleToolsContext } from './title-tools-context'

// Never makes the title's 28 px line taller: 32 px (44 on touch) buttons with negative block margins.
const NO_GROWTH = '-my-0.5 pointer-coarse:-my-2'

// The title's row: the heading, then the tools, outside the heading so its name stays the title.
export function TitleRow({
  hasTitle,
  leading,
  children,
}: {
  hasTitle: boolean
  leading?: ReactNode
  children: ReactNode
}) {
  const tools = useContext(TitleToolsContext)
  const help = hasTitle ? tools?.help : undefined
  const copy = hasTitle ? tools?.copy : undefined

  return (
    <div className="group/title flex items-start gap-1.5">
      {leading}
      {children}
      {help ? (
        <DeferredTooltip content={help.tooltip}>
          <a
            href={help.href}
            target="_blank"
            rel="noopener"
            aria-label={help.label}
            className={cx(
              buttonClassName({ variant: 'quiet', size: 'icon' }),
              'shrink-0 text-text-1b',
              NO_GROWTH,
            )}
          >
            {LayoutIcons.help}
          </a>
        </DeferredTooltip>
      ) : null}
      {copy ? (
        // The fade is on a wrapper: on the button its transition would override the press of btn-press (ticket 543).
        <span className="inline-flex shrink-0 opacity-0 transition-opacity duration-120 group-hover/title:opacity-100 group-focus-within/title:opacity-100 has-focus-visible:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
          <CopyButton label={copy.label} onCopy={copy.onCopy} className={NO_GROWTH} />
        </span>
      ) : null}
    </div>
  )
}
