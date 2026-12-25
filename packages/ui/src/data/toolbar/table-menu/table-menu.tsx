import { useWide } from '../../../_shared/use-wide'
import { Button } from '../../../actions/actions'
import { Menu, MenuContent, MenuItem, MenuTrigger, Tooltip } from '../../../overlays/overlays'
import type { ListConfig } from '../../config/_shared/list-config'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { defaultListState, isListEdited } from '../../state/list-state/list-state'
import { TableMenuColumns } from './table-menu.table-menu-columns'
import { TableMenuSort } from './table-menu.table-menu-sort'

export type TableMenuProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
  // The list's active mode: the tree sorts by no column, as its head does not.
  mode?: string | undefined
}

type TableMenuItems = { columns: boolean; sort: boolean; reset: boolean }

// What the «…» offers here, from the config's `menu`: the columns on desktop, the sort on touch, the reset only while
// the table is not as it opened and it has no views (their button has it), and no sort while the tree is drawn. Saving a view and exporting come with their tickets (`UNBUILT_LIST_OPTIONS`).
export function tableMenuItems<Row>(
  config: ListConfig<Row>,
  { state, wide, mode }: { state: ListState; wide: boolean; mode?: string | undefined },
): TableMenuItems {
  const { menu, columns, viewsOn } = resolveListConfig(config)
  const tree = mode === 'tree' && config.tree !== undefined

  return {
    // A tree list has no columns to hide.
    columns:
      wide &&
      !(tree && config.tree?.row) &&
      menu.includes('columns') &&
      columns.some((column) => !column.locked),
    sort: !wide && !tree && menu.includes('sort') && columns.some((column) => column.sort),
    reset: !viewsOn && menu.includes('reset') && isListEdited(config, state),
  }
}

export const hasTableMenu = (items: TableMenuItems) => items.columns || items.sort || items.reset

// docs/design/components.md, Table menu: a subtle «…» icon button with its tooltip, at the end of the toolbar; each
// item has its icon and its text. With nothing to offer it is not drawn.
export function TableMenu<Row>(props: TableMenuProps<Row>) {
  const { config, state, onStateChange, labels, mode } = props
  const wide = useWide()
  const items = tableMenuItems(config, { state, wide, mode })
  if (!hasTableMenu(items)) return null
  const resolved = resolveListConfig(config)
  const parts = { config: resolved, state, onStateChange, labels }

  return (
    <Menu>
      <Tooltip content={labels.tableOptions} hideOnTouch>
        <MenuTrigger asChild>
          <Button variant="subtle" size="icon" aria-label={labels.tableOptions}>
            {DataIcons.dots}
          </Button>
        </MenuTrigger>
      </Tooltip>
      <MenuContent>
        {items.columns && <TableMenuColumns {...parts} />}
        {items.sort && <TableMenuSort {...parts} />}
        {items.reset && (
          <MenuItem onSelect={() => onStateChange(defaultListState(config))}>
            {DataIcons.reset}
            {labels.resetTable}
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  )
}
