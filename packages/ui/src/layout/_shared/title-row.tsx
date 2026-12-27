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
  const datum = hasTitle ? tools?.datum : undefined
  const help = hasTitle ? tools?.help : undefined
  const copy = hasTitle ? tools?.copy : undefined

  return (
    <div className="group/copy flex items-start gap-1.5">
      {leading}
      {children}
      {datum ? (
        <CopyButton
          icon="data"
          onHover
          label={datum.label}
          onCopy={datum.onCopy}
          className={NO_GROWTH}
        />
      ) : null}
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
        <CopyButton label={copy.label} onCopy={copy.onCopy} className={cx('shrink-0', NO_GROWTH)} />
      ) : null}
    </div>
  )
}
