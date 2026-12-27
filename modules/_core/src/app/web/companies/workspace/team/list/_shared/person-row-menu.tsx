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
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { RowIcons } from '../../../../../_shared/layout/_shared/row-icons'
import type { Invited } from '../../renewal/renewal.hook'

// What a row offers without opening it: of an invitation, a new link or to cancel it. A person has none yet, so no menu:
// giving them an access comes with its own ticket (#413).
export function PersonRowMenu({
  row: { id, type, email, invitation },
  onRenew,
  onCancel,
}: {
  row: MemberRow
  onRenew: (invited: Invited) => void
  onCancel: (invited: Invited) => void
}) {
  const { t } = useTranslation('team')
  if (type !== 'invitation' || !invitation) return null
  const invited = { id, email, altKey: invitation.altKey }

  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="subtle" size="icon" aria-label={t('list.actions_of', { name: email })}>
          {RowIcons.dots}
        </Button>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onSelect={() => onRenew(invited)}>
          <MenuIcon name="renew" />
          {t('invitation.renew')}
        </MenuItem>
        <MenuSeparator />
        <MenuItem danger onSelect={() => onCancel(invited)}>
          <MenuIcon name="cancel" />
          {t('invitation.cancel')}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
