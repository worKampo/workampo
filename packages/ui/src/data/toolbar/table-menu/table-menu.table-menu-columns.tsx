import {
  MenuCheckboxItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from '../../../overlays/overlays'
import type { ResolvedListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { toggleColumn } from '../../state/list-state/list-state'

// «Columnas visibles ›» (desktop): every column in the table's order, checked while shown; the locked ones (the first)
// stay checked and cannot be chosen.
export function TableMenuColumns<Row>({
  config,
  state,
  onStateChange,
  labels,
}: {
  config: ResolvedListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
}) {
  return (
    <MenuSub>
      <MenuSubTrigger icon={DataIcons.columns}>{labels.visibleColumns}</MenuSubTrigger>
      <MenuSubContent>
        {config.columns.map((column) => (
          <MenuCheckboxItem
            key={column.id}
            checked={column.locked === true || !state.hidden.includes(column.id)}
            disabled={column.locked}
            onCheckedChange={() => onStateChange(toggleColumn(config, state, column.id))}
          >
            {column.label}
          </MenuCheckboxItem>
        ))}
      </MenuSubContent>
    </MenuSub>
  )
}
