import type { ListCounts } from '@workampo/protocol/list-query'
import { useRef, useState } from 'react'
import { cx } from '../../../_shared/cx'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
  Tooltip,
} from '../../../overlays/overlays'
import { framedClass, framedClearClass, framedMainClass } from '../../_shared/framed'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import {
  currentView,
  defaultListState,
  isListEdited,
  viewNamed,
  viewState,
} from '../../state/list-state/list-state'
import { viewCount } from './views-button.view-count'

export type ViewsButtonProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // The server's counts and total, for the number of each view.
  counts?: ListCounts | undefined
  total?: number | undefined
}

// docs/design/patterns.md, Lists, Views: the eye, right before «…». Alone while the table is as it opens; with the
// view's name, a dot when it is edited and the × that leaves it otherwise. Its menu picks a view and undoes the edits.
export function ViewsButton<Row>(props: ViewsButtonProps<Row>) {
  const { state, onStateChange, labels, counts, total } = props
  const trigger = useRef<HTMLButtonElement>(null)
  // The focus comes back here when the menu closes and when the view is left: a tooltip then would cover the table's
  // head until the focus moves. It is back once the pointer enters or the focus leaves.
  const [quiet, setQuiet] = useState(false)
  const config = resolveListConfig(props.config)
  const view = currentView(config, state)
  if (!view) return null

  const edited = isListEdited(config, state)
  const away = view.id !== config.startView
  const named = viewNamed(config, state)
  const tip = edited ? labels.viewEdited(view.label) : view.label
  const pick = (id: string) => {
    const next = config.views?.find((candidate) => candidate.id === id)
    if (next) onStateChange(viewState(config, next))
  }

  return (
    <Menu onOpenChange={() => setQuiet(true)}>
      {/* At the end of the bar. On a phone the name does not fit there: with it, the button has a line of its own under it. */}
      <div
        className={cx(
          'ms-auto flex min-w-0 justify-end',
          named && 'max-sm:order-last max-sm:basis-full',
        )}
      >
        <span className={framedClass(away)}>
          <Tooltip content={named ? tip : labels.views} disabled={quiet} hideOnTouch>
            <MenuTrigger asChild>
              <button
                ref={trigger}
                onPointerEnter={() => setQuiet(false)}
                onBlur={() => setQuiet(false)}
                type="button"
                aria-label={named ? labels.viewButton(view.label, edited) : labels.views}
                className={cx(framedMainClass, 'text-body font-medium')}
              >
                {DataIcons.eye}
                {named && (
                  <>
                    <bdi className="truncate">{view.label}</bdi>
                    {edited && (
                      <span
                        aria-hidden="true"
                        data-view-dot=""
                        className="size-1.5 shrink-0 rounded-full bg-warn-dot"
                      />
                    )}
                    {DataIcons.treeFold}
                  </>
                )}
              </button>
            </MenuTrigger>
          </Tooltip>
          {away && (
            <Tooltip content={labels.removeView} hideOnTouch>
              <button
                type="button"
                aria-label={labels.removeView}
                onClick={() => {
                  onStateChange(defaultListState(config))
                  setQuiet(true)
                  // This button goes with the view: the focus stays on the one beside it.
                  trigger.current?.focus()
                }}
                className={framedClearClass}
              >
                {DataIcons.x}
              </button>
            </Tooltip>
          )}
        </span>
      </div>
      <MenuContent className="w-max min-w-65 max-w-80">
        <MenuRadioGroup label={labels.predefinedViews} value={view.id} onValueChange={pick}>
          {config.views?.map((each) => {
            const count = viewCount(config, { view: each, state, counts, total })

            return (
              <MenuRadioItem key={each.id} value={each.id}>
                <span className="min-w-0 truncate">
                  <bdi>{each.label}</bdi>
                  {count !== undefined && ` · ${count}`}
                </span>
              </MenuRadioItem>
            )
          })}
        </MenuRadioGroup>
        {edited && config.menu.includes('reset') && (
          <>
            <MenuSeparator />
            <MenuItem onSelect={() => onStateChange(viewState(config, view))}>
              {DataIcons.reset}
              {labels.resetView}
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}
