import {
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from '../../../overlays/overlays'
import type { ResolvedListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'

const ASCENDING = 'asc'
const DESCENDING = 'desc'

// «Ordenar por ›» (touch): the sortable columns, a line and «Dirección», whose words follow the sorted column's type.
// There is always a sort, so nothing here is ever disabled and there is no «Sin orden».
export function TableMenuSort<Row>({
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
  const sortable = config.columns.filter((column) => column.sort)
  const descending = state.sort.startsWith('-')
  const by = state.sort.replace(/^-/, '')
  const kind = sortable.find((column) => column.id === by)?.sort ?? 'text'
  const [up, down] = labels.directionWords[kind]
  const sortBy = (id: string, descend: boolean) =>
    onStateChange({ ...state, sort: descend ? `-${id}` : id, page: 1 })

  return (
    <MenuSub>
      <MenuSubTrigger icon={DataIcons.sort}>{labels.sortBy}</MenuSubTrigger>
      <MenuSubContent>
        <MenuRadioGroup
          label={labels.sortBy}
          value={by}
          onValueChange={(id) => sortBy(id, descending)}
        >
          {sortable.map((column) => (
            <MenuRadioItem key={column.id} value={column.id}>
              {column.label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuRadioGroup
          label={labels.direction}
          value={descending ? DESCENDING : ASCENDING}
          onValueChange={(direction) => sortBy(by, direction === DESCENDING)}
        >
          <MenuRadioItem value={ASCENDING}>{up}</MenuRadioItem>
          <MenuRadioItem value={DESCENDING}>{down}</MenuRadioItem>
        </MenuRadioGroup>
      </MenuSubContent>
    </MenuSub>
  )
}
