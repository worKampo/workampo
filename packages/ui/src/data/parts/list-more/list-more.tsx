import { useLayoutEffect, useRef } from 'react'
import { useWide } from '../../../_shared/use-wide'
import { Button } from '../../../actions/button/button'
import type { ListConfig } from '../../config/_shared/list-config'
import type { DataListLabels, ListLoadMore, ListState } from '../../data-list/data-list.types'
import { PageSize } from '../_shared/page-size'
import { countOf } from '../list-pager/list-pager'

export type ListMoreProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // Rows loaded so far: a list by cursor has no total.
  loaded: number
  loadMore?: ListLoadMore | undefined
}

// docs/design/components.md, "Pager": the bar of a list by cursor, in place of the numbered pages. The count of the
// rows loaded and what they cover, the size of each load, and «Cargar más» until nothing is left; then it says so and
// offers to reach further, if the list can.
export function ListMore<Row>(props: ListMoreProps<Row>) {
  const { config, state, onStateChange, labels, loaded, loadMore } = props
  const wide = useWide()
  const hasMore = loadMore?.hasMore === true
  const focus = useBarFocus({ hasMore, loading: loadMore?.loading === true })
  if (config.pager === false || loaded < 1) return null
  const { tail, end: ending } = config.pager ?? {}
  const count = countOf(config, loaded)

  return (
    <nav
      aria-label={labels.loadMore}
      className="flex flex-wrap items-center justify-between gap-3 text-body text-text-2"
    >
      <span aria-live="polite">{tail ? `${count} · ${tail}` : count}</span>
      <span className="flex flex-wrap items-center gap-2">
        {wide && (
          <PageSize
            label={labels.rowsPerLoad}
            state={state}
            onStateChange={onStateChange}
            labels={labels}
          />
        )}
        {hasMore ? (
          <Button
            ref={focus.button}
            variant="secondary"
            size="small"
            aria-busy={loadMore.loading || undefined}
            onClick={() => {
              if (loadMore.loading) return
              focus.asked.current = true
              loadMore.onLoad()
            }}
          >
            {loadMore.loading ? labels.loadingMore : labels.loadMore}
          </Button>
        ) : (
          <>
            <span ref={focus.text} tabIndex={-1} className="outline-hidden">
              {ending?.text ?? labels.noMore}
            </span>
            {ending?.action && (
              <Button
                variant="ghost"
                size="small"
                // On a phone it goes under the text: its own padding would leave it out of line.
                className="max-sm:-ms-3"
                onClick={() => {
                  focus.asked.current = true
                  ending.action?.act()
                }}
              >
                {ending.action.label}
              </Button>
            )}
          </>
        )}
      </span>
    </nav>
  )
}

// The last load takes «Cargar más» away under the focus, and reaching further takes its button away: the focus goes to
// what comes in its place, the text that says nothing is left or «Cargar más», never to the body. The focus already
// somewhere (the person moved it) is left alone.
function useBarFocus({ hasMore, loading }: { hasMore: boolean; loading: boolean }) {
  const text = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const asked = useRef(false)

  useLayoutEffect(() => {
    if (!asked.current) return
    // Still loading: what it brings may change the bar again.
    asked.current = loading
    if (document.activeElement === document.body) (hasMore ? button : text).current?.focus()
  }, [hasMore])

  return { text, button, asked }
}
