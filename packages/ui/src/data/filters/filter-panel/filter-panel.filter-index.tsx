import type { ListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import { type Draft, summaryOf } from './filter-panel.filter-model'

// The two-level panel's first level: a row per filter with what it has chosen (in bold) and ›.
export function FilterIndex<Row>({
  config,
  draft,
  labels,
  onOpen,
}: {
  config: ListConfig<Row>
  draft: Draft
  labels: DataListLabels
  onOpen: (id: string) => void
}) {
  return (
    <div className="flex flex-col">
      {config.filters?.map((group) => {
        const { text, chosen } = summaryOf({ group, draft, labels })

        return (
          <button
            key={group.id}
            type="button"
            aria-label={`${group.label}: ${text}`}
            data-row={group.id}
            onClick={() => onOpen(group.id)}
            className="flex min-h-9 items-center gap-2 rounded-lg px-1 text-start text-body hover:bg-text/7 pointer-coarse:min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
          >
            <span className="text-text-1">{group.label}</span>
            <span className={chosen ? 'ms-auto font-semibold text-text' : 'ms-auto text-text-2'}>
              {text}
            </span>
            {DataIcons.chevronRight}
          </button>
        )
      })}
    </div>
  )
}
