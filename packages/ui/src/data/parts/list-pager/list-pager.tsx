import { useId } from 'react'
import { cx } from '../../../_shared/cx'
import { useWide } from '../../../_shared/use-wide'
import { Select } from '../../../forms/select/select'
import type { ListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { withPage, withPageSize } from '../../state/list-state/list-state'
import { PagerArrow } from './list-pager.pager-arrow'

const SIZES = [25, 50, 100]

export type ListPagerProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  total: number
}

type PageItem = number | 'gap-before' | 'gap-after'

// Every page up to 7; past that the first, the last and the neighbours of the current one, with a gap between.
function pageItems(current: number, last: number): PageItem[] {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1)
  const from = Math.max(2, Math.min(current - 1, last - 3))
  const to = Math.min(last - 1, Math.max(current + 1, 4))
  const middle = Array.from({ length: to - from + 1 }, (_, index) => from + index)

  return [
    1,
    ...(from > 2 ? (['gap-before'] as const) : []),
    ...middle,
    ...(to < last - 1 ? (['gap-after'] as const) : []),
    last,
  ]
}

const PAGE =
  'h-8 min-w-8 rounded-md px-2 text-body text-text-1 hover:bg-surface-hover pointer-coarse:h-11 pointer-coarse:min-w-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui'
const CURRENT = 'bg-ui font-semibold text-on-ui hover:bg-ui'

export function countOf<Row>(config: ListConfig<Row>, total: number): string {
  if (config.countText) return config.countText(total)

  return total === 1 ? `1 ${config.noun.one}` : `${total} ${config.noun.many}`
}

// docs/design/components.md, "Pager": the count and the size, the numbered pages; on touch «Página 2 de 5» and two arrows.
export function ListPager<Row>({
  config,
  state,
  onStateChange,
  labels,
  total,
}: ListPagerProps<Row>) {
  const wide = useWide()
  const sizeId = useId()
  if (config.pager === false || total < 1) return null
  // Pages show past the smallest size, so the size can always be changed back.
  if (total <= (SIZES[0] ?? 25)) {
    return (
      <div className="text-body text-text-2">
        <span aria-live="polite">{countOf(config, total)}</span>
      </div>
    )
  }

  const size = state.pageSize
  const last = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Math.max(1, state.page), last)
  const from = (current - 1) * size + 1
  const go = (page: number) => onStateChange(withPage(state, page))
  const arrows = (
    <>
      <PagerArrow
        label={labels.previousPage}
        icon={DataIcons.chevronLeft}
        disabled={current <= 1}
        tooltip={wide}
        onClick={() => go(current - 1)}
      />
      {wide &&
        pageItems(current, last).map((item) =>
          typeof item === 'number' ? (
            <button
              key={item}
              type="button"
              aria-label={labels.page(item)}
              aria-current={item === current ? 'page' : undefined}
              className={cx(PAGE, item === current && CURRENT)}
              onClick={() => go(item)}
            >
              {item}
            </button>
          ) : (
            <span key={item} aria-hidden="true" className="text-text-2">
              …
            </span>
          ),
        )}
      <PagerArrow
        label={labels.nextPage}
        icon={DataIcons.chevronRight}
        disabled={current >= last}
        tooltip={wide}
        onClick={() => go(current + 1)}
      />
    </>
  )

  return (
    <nav
      aria-label={labels.pagination}
      className="flex flex-wrap items-center justify-between gap-3 text-body text-text-2"
    >
      <span aria-live="polite">
        {wide
          ? labels.range({ from, to: Math.min(total, current * size), total })
          : labels.pageOf(current, last)}
      </span>
      <span className="flex items-center gap-1">
        {wide && (
          <>
            <label className="sr-only" htmlFor={sizeId}>
              {labels.rowsPerPage}
            </label>
            <Select
              id={sizeId}
              className="w-28"
              value={String(size)}
              onChange={(event) => onStateChange(withPageSize(state, Number(event.target.value)))}
            >
              {SIZES.map((value) => (
                <option key={value} value={String(value)}>
                  {labels.rows(value)}
                </option>
              ))}
            </Select>
            <span className="w-3" />
          </>
        )}
        {arrows}
      </span>
    </nav>
  )
}
