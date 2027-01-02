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
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { RowIcons } from '../../../../../../web/_shared/layout/_shared/row-icons'
import { useSettingNames } from '../../../../../_shared/limits/_shared/setting-names.hook'
import { useCanChange } from '../../_shared/can-change.hook'

// What a row offers without opening it. A general setting is never removed, and for whoever cannot change it there is no
// menu.
export function SettingMenu({
  row,
  onChange,
  onRemove,
}: {
  row: SettingRow
  onChange: (row: SettingRow) => void
  onRemove: (row: SettingRow) => void
}) {
  const { t } = useTranslation('backoffice')
  const { fullName } = useSettingNames()
  const canChange = useCanChange(row)
  if (!canChange) return null

  return (
    <Menu>
      <MenuTrigger asChild>
        <Button
          variant="subtle"
          size="icon"
          aria-label={t('platform_settings.list.actions_of', { name: fullName(row) })}
        >
          {RowIcons.dots}
        </Button>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onSelect={() => onChange(row)}>
          <MenuIcon name="edit" />
          {t('platform_settings.change.ask')}
        </MenuItem>
        {row.for !== 'all' && (
          <>
            <MenuSeparator />
            <MenuItem danger onSelect={() => onRemove(row)}>
              <MenuIcon name="remove" />
              {t('platform_settings.remove.ask')}
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}
