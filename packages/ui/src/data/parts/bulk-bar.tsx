import { Button } from '../../actions/button'
import { DeferredTooltip } from '../../overlays/deferred-tooltip'
import type { ListConfig } from '../config/list-config'
import type { DataListLabels } from '../data-list.types'

export type BulkBarProps<Row> = {
  config: ListConfig<Row>
  labels: DataListLabels
  selected: string[]
  onSelectedChange: (ids: string[]) => void
}

// docs/design/components.md, "Bulk bar": the count, the page's actions with text, then after a line the common ones,
// icon only with a tooltip. What an action returns stays chosen; nothing returned clears the selection.
export function BulkBar<Row>({ config, labels, selected, onSelectedChange }: BulkBarProps<Row>) {
  if (selected.length === 0 || !config.select) return null
  const { bulk, common = [] } = config.select
  const run = (act: (ids: string[]) => string[] | undefined) => () =>
    onSelectedChange(act(selected) ?? [])

  return (
    <section
      aria-label={labels.bulkActions}
      className="flex flex-wrap items-center gap-2 border-b border-border bg-surface py-2 pr-3 pl-4"
    >
      <span role="status" className="mr-auto font-semibold text-text">
        {labels.selected(selected.length)}
      </span>
      {bulk.map((action) => (
        <Button key={action.id} variant="secondary" size="small" onClick={run(action.act)}>
          {action.label}
        </Button>
      ))}
      {common.length > 0 && (
        <hr aria-orientation="vertical" className="h-5 w-px border-0 bg-border-hard" />
      )}
      {common.map((action) => (
        <DeferredTooltip key={action.id} content={action.label}>
          <Button
            variant="secondary"
            size="icon"
            aria-label={action.label}
            onClick={run(action.act)}
          >
            {action.icon}
          </Button>
        </DeferredTooltip>
      ))}
    </section>
  )
}
