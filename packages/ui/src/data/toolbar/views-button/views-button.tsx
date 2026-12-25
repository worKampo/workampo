import type { ListCounts } from '@workampo/protocol/list-query'
import { Fragment, useRef, useState } from 'react'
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
import type { DataListLabels, ListState, SavedViewActions } from '../../data-list/data-list.types'
import {
  currentView,
  defaultListState,
  isListEdited,
  viewNamed,
  viewState,
} from '../../state/list-state/list-state'
import { SavedViewDialogs } from './views-button.saved-view-dialogs'
import { SavedViewItems } from './views-button.saved-view-items'
import { useSavedViews } from './views-button.saved-views.hook'
import { viewCount } from './views-button.view-count'

export type ViewsButtonProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // The server's counts and total, for the number of each view.
  counts?: ListCounts | undefined
  total?: number | undefined
  // What the person does with their own views; with none, the menu only picks one.
  actions?: SavedViewActions | undefined
}

// docs/design/patterns.md, Lists, Views: the eye, right before «…». Alone while the table is as it opens; with the
// view's name, a dot when it is edited and the × that leaves it otherwise. Its menu picks a view, saves, renames and
// deletes the person's own ones, and undoes the edits.
export function ViewsButton<Row>(props: ViewsButtonProps<Row>) {
  const { state, onStateChange, labels, counts, total } = props
  const trigger = useRef<HTMLButtonElement>(null)
  // The focus comes back here when the menu closes and when the view is left: a tooltip then would cover the table's
  // head until the focus moves. It is back once the pointer enters or the focus leaves.
  const [quiet, setQuiet] = useState(false)
  const config = resolveListConfig(props.config)
  const view = currentView(config, state)
  const saving = useSavedViews({ config, state, onStateChange, actions: props.actions, view })
  if (!view) return null

  const edited = isListEdited(config, state)
  const away = view.id !== config.startView
  const named = viewNamed(config, state)
  const tip = edited ? labels.viewEdited(view.label) : view.label
  const groups = [
    { label: labels.predefinedViews, views: config.views?.filter((each) => !each.saved) ?? [] },
    { label: labels.savedViews.group, views: config.views?.filter((each) => each.saved) ?? [] },
  ].filter((group) => group.views.length > 0)
  const canSave = saving.actions !== undefined && config.menu.includes('save')
  const canReset = edited && config.menu.includes('reset')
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
      {/* With many saved views they scroll, so what the menu does stays in reach. */}
      <MenuContent className="flex max-h-(--radix-dropdown-menu-content-available-height) w-max min-w-65 max-w-80 flex-col overflow-y-auto">
        {/* As wide as the menu, so the scroll does not cut the ends of its separators. */}
        <div
          className={cx(
            '-mx-1 overflow-y-auto overscroll-contain px-1',
            // A few stay in sight on a low screen; a list with a single view is not that tall.
            (config.views?.length ?? 0) > 1 && 'min-h-24',
          )}
        >
          {groups.map((group, index) => (
            <Fragment key={group.label}>
              {index > 0 && <MenuSeparator />}
              <MenuRadioGroup label={group.label} value={view.id} onValueChange={pick}>
                {group.views.map((each) => {
                  const count = viewCount(config, { view: each, state, counts, total })

                  return (
                    <MenuRadioItem key={each.id} value={each.id}>
                      {/* Whole, on more lines if need be: two long names may differ only at their end. */}
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        <bdi>{each.label}</bdi>
                        {count !== undefined && (
                          <span className="whitespace-nowrap"> · {count}</span>
                        )}
                      </span>
                    </MenuRadioItem>
                  )
                })}
              </MenuRadioGroup>
            </Fragment>
          ))}
        </div>
        <div className="shrink-0">
          {(canSave || canReset) && <MenuSeparator />}
          {canSave && <SavedViewItems {...{ view, edited, saving, labels }} />}
          {canReset && (
            <MenuItem onSelect={() => onStateChange(viewState(config, view))}>
              {DataIcons.reset}
              {labels.resetView}
            </MenuItem>
          )}
          {canSave && view.saved && (
            <MenuItem danger onSelect={() => saving.ask('remove')}>
              {DataIcons.remove}
              {labels.savedViews.remove}
            </MenuItem>
          )}
        </div>
      </MenuContent>
      <SavedViewDialogs
        saving={saving}
        views={config.views ?? []}
        labels={labels.savedViews}
        closeLabel={labels.close}
        returnFocus={() => trigger.current}
      />
    </Menu>
  )
}
