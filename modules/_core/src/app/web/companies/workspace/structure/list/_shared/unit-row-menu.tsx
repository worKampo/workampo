import { Button } from '@workampo/ui/actions'
import {
  Menu,
  MenuContent,
  MenuIcon,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { RowIcons } from '../../../../../_shared/layout/_shared/row-icons'

// What the person can do with a unit they manage from its row: put another inside (where they manage inside), move it
// and deactivate it (where they manage it); a deactivated unit only offers «Reactivar», and only when the unit above is
// on. The company's row has no menu: «Nueva» adds under it, and it never moves. A menu with nothing in it is not drawn.
export function UnitRowMenu({
  row,
  parentActive,
  onAddInside,
  onMove,
  onDeactivate,
  onReactivate,
}: {
  row: UnitRow
  parentActive: boolean
  onAddInside: (id: string) => void
  onMove: (id: string) => void
  onDeactivate: (id: string) => void
  onReactivate: (id: string) => void
}) {
  const { t } = useTranslation('structure')
  if (row.isRoot || !row.manage) return null
  const canAdd = row.manageInside && row.isActive
  const canReactivate = !row.isActive && parentActive
  if (!row.isActive && !canReactivate) return null

  return (
    <Menu>
      <MenuTrigger asChild>
        <Button
          variant="secondary"
          size="icon"
          aria-label={t('list.actions_of', { name: row.name })}
        >
          {RowIcons.dots}
        </Button>
      </MenuTrigger>
      <MenuContent align="end">
        {canAdd && (
          <MenuItem onSelect={() => onAddInside(row.id)}>
            <MenuIcon name="plus" />
            {t('list.add_inside')}
          </MenuItem>
        )}
        {row.isActive && (
          <MenuItem onSelect={() => onMove(row.id)}>
            <MenuIcon name="move" />
            {t('list.move')}
          </MenuItem>
        )}
        {row.isActive && <MenuSeparator />}
        {row.isActive && (
          <MenuItem danger onSelect={() => onDeactivate(row.id)}>
            <MenuIcon name="off" />
            {t('list.deactivate')}
          </MenuItem>
        )}
        {canReactivate && (
          <MenuItem onSelect={() => onReactivate(row.id)}>
            <MenuIcon name="reactivate" />
            {t('list.reactivate')}
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  )
}
