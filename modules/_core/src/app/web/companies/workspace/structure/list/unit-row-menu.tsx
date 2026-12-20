import { Button } from '@workampo/ui/actions'
import { Menu, MenuContent, MenuIcon, MenuItem, MenuTrigger } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { RowIcons } from '../../../../_shared/layout/row-icons'

// What the person can do with a unit they manage from its row: put another inside (where they manage inside) and move it
// (where they manage it). The company's row has no menu: «Nueva» adds under it, and it never moves.
export function UnitRowMenu({
  row,
  onAddInside,
  onMove,
}: {
  row: UnitRow
  onAddInside: (id: string) => void
  onMove: (id: string) => void
}) {
  const { t } = useTranslation('structure')
  const canAdd = row.manageInside && row.isActive
  const canMove = row.manage
  if (row.isRoot || !row.manage) return null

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
        {canMove && (
          <MenuItem onSelect={() => onMove(row.id)}>
            <MenuIcon name="move" />
            {t('list.move')}
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  )
}
