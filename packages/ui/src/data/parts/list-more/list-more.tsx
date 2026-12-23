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
  const end = useEndFocus(hasMore)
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
            variant="secondary"
            size="small"
            aria-busy={loadMore.loading || undefined}
            onClick={() => {
              if (loadMore.loading) return
              end.asked.current = true
              loadMore.onLoad()
            }}
          >
            {loadMore.loading ? labels.loadingMore : labels.loadMore}
          </Button>
        ) : (
          <>
            <span ref={end.text} tabIndex={-1} className="outline-hidden">
              {ending?.text ?? labels.noMore}
            </span>
            {ending?.action && (
              <Button variant="ghost" size="small" onClick={ending.action.act}>
                {ending.action.label}
              </Button>
            )}
          </>
        )}
      </span>
    </nav>
  )
}

// The last load takes «Cargar más» away under the focus: it goes to the text that says nothing is left, never to the
// body. The focus already somewhere (the person moved it) is left alone.
function useEndFocus(hasMore: boolean) {
  const text = useRef<HTMLSpanElement>(null)
  const asked = useRef(false)

  useLayoutEffect(() => {
    if (hasMore || !asked.current) return
    asked.current = false
    if (document.activeElement === document.body) text.current?.focus()
  }, [hasMore])

  return { text, asked }
}
