import { Button } from '@workampo/ui/actions'
import { Menu, MenuContent, MenuIcon, MenuItem, MenuTrigger } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useCopy } from '../../../../../_shared/copy/copy.hook'
import { RowIcons } from '../../../../../_shared/layout/_shared/row-icons'

// What a person's row offers without opening them. Changing their access comes with its own ticket.
export function PersonRowMenu({ row: { name, email } }: { row: MemberRow }) {
  const { t } = useTranslation('team')
  const { copyText } = useCopy()

  return (
    <Menu>
      <MenuTrigger asChild>
        <Button
          variant="subtle"
          size="icon"
          aria-label={t('list.actions_of', { name: name || email })}
        >
          {RowIcons.dots}
        </Button>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onSelect={() => void copyText(email, t('list.email_copied'))}>
          <MenuIcon name="copy" />
          {t('list.copy_email')}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
