import type { ReactNode } from 'react'
import { Button } from '../../actions/button/button'
import { TitleRow } from '../../layout/_shared/title-row'
import { type TitleTools, TitleToolsContext } from '../../layout/_shared/title-tools-context'
import { DeferredTooltip } from '../deferred-tooltip/deferred-tooltip'
import { OverlaysIcons } from '../overlays-icons'

// The drawer's head: its title (announced alone when it is a record's), its meta, its own tools and «Cerrar».
const EDITABLE = 'input:not([type="hidden"]), textarea, select, [contenteditable]'

export function DrawerHead({
  titleId,
  title,
  avatar,
  record,
  meta,
  tools,
  closeLabel,
  onClose,
  holdFocus = false,
}: {
  titleId: string
  title: string
  avatar?: ReactNode
  record: boolean
  meta?: ReactNode
  tools: TitleTools | undefined
  closeLabel: string
  onClose: () => void
  holdFocus?: boolean
}) {
  return (
    <div className="flex items-start gap-2 border-b border-border px-6 pt-6 pb-4 max-sm:px-4">
      {avatar ? <div className="shrink-0">{avatar}</div> : null}
      <div className="flex min-w-0 grow flex-col gap-1">
        {/* A drawer's own tools, not the page's behind it. */}
        <TitleToolsContext.Provider value={tools}>
          <TitleRow hasTitle>
            <h2
              id={titleId}
              data-drawer-title
              tabIndex={record ? -1 : undefined}
              className="min-w-0 text-base font-semibold wrap-anywhere text-text outline-none"
            >
              {title}
            </h2>
          </TitleRow>
        </TitleToolsContext.Provider>
        {meta ? <div className="text-body text-text-2">{meta}</div> : null}
      </div>
      <DeferredTooltip content={closeLabel}>
        <Button
          variant="quiet"
          size="icon"
          aria-label={closeLabel}
          data-drawer-close-button
          onClick={onClose}
          onMouseDown={(event) => {
            // Only a field loses what it holds by being left; anywhere else the press takes the focus as usual.
            if (holdFocus && document.activeElement?.matches(EDITABLE)) event.preventDefault()
          }}
          className="shrink-0 text-text-1b"
        >
          {OverlaysIcons.close}
        </Button>
      </DeferredTooltip>
    </div>
  )
}
