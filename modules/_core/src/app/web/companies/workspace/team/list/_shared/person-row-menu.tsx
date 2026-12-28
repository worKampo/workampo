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
import { useMe } from '#app/use-cases/access/me.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { RowIcons } from '../../../../../_shared/layout/_shared/row-icons'
import type { Invited } from '../../renewal/renewal.hook'

// What a row offers without opening it: of an invitation, a new link or to cancel it; of a person, another access or, when
// the reader manages all they have, to remove them. The owner and oneself have no menu, since nobody changes their
// accesses from here.
export function PersonRowMenu({
  row,
  onGive,
  onRemove,
  onRenew,
  onCancel,
}: {
  row: MemberRow
  onGive: (row: MemberRow) => void
  onRemove: (row: MemberRow) => void
  onRenew: (invited: Invited) => void
  onCancel: (invited: Invited) => void
}) {
  const { t } = useTranslation('team')
  const me = useMe().data?.id
  const { id, email, invitation, access } = row
  const invited = invitation && { id, email, altKey: invitation.altKey }
  if (!invited && (!me || row.userId === me || access?.roleKey === 'owner')) return null

  return (
    <Menu>
      <MenuTrigger asChild>
        <Button
          variant="subtle"
          size="icon"
          aria-label={t('list.actions_of', { name: row.name || email })}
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
          <>
            <MenuItem onSelect={() => onGive(row)}>
              <MenuIcon name="shield" />
              {t('access.give_menu')}
            </MenuItem>
            {!row.hasAccessOutside && (
              <>
                <MenuSeparator />
                <MenuItem danger onSelect={() => onRemove(row)}>
                  <MenuIcon name="personRemove" />
                  {t('removal.menu')}
                </MenuItem>
              </>
            )}
          </>
        )}
      </MenuContent>
    </Menu>
  )
}
