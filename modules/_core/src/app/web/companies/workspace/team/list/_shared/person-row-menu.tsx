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
import { useCopy } from '../../../../../_shared/copy/copy.hook'
import { RowIcons } from '../../../../../_shared/layout/_shared/row-icons'
import type { Invited } from '../../renewal/renewal.hook'

// What a row offers without opening it: of an invitation, a new link or to cancel it. Changing the access of a person
// comes with its own ticket.
export function PersonRowMenu({
  row: { id, type, name, email, invitation },
  onRenew,
  onCancel,
}: {
  row: MemberRow
  onRenew: (invited: Invited) => void
  onCancel: (invited: Invited) => void
}) {
  const { t } = useTranslation('team')
  const { copyText } = useCopy()
  const invited = type === 'invitation' && invitation && { id, email, altKey: invitation.altKey }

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
        {invited ? (
          <>
            <MenuItem onSelect={() => onRenew(invited)}>
              <MenuIcon name="renew" />
              {t('invitation.renew')}
            </MenuItem>
            <MenuSeparator />
            <MenuItem danger onSelect={() => onCancel(invited)}>
              <MenuIcon name="cancel" />
              {t('invitation.cancel')}
            </MenuItem>
          </>
        ) : (
          <MenuItem onSelect={() => void copyText(email, t('list.email_copied'))}>
            <MenuIcon name="copy" />
            {t('list.copy_email')}
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  )
}
