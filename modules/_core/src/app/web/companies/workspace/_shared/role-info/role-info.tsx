import { Button } from '@workampo/ui/actions'
import { Tooltip } from '@workampo/ui/overlays'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES_BY_STRENGTH } from '#domain/companies/roles/strongest-role/strongest-role'
import { WorkspaceIcons } from '../workspace-icons'
import { RoleInfoDialog } from './role-info.dialog'

// ⓘ beside a role: what it can do, in a dialog, without leaving what is being done. A role this web does not know has none.
export function RoleInfo({ slug, roleKey }: { slug: string; roleKey: string }) {
  const { t } = useTranslation('roles')
  const [isOpen, setIsOpen] = useState(false)
  const role = ROLES_BY_STRENGTH.find((key) => key === roleKey)
  if (!role) return null
  const label = t(`info.${role}`)

  return (
    <>
      <Tooltip content={label} hideOnTouch>
        <Button
          variant="quiet"
          size="icon"
          aria-label={label}
          aria-haspopup="dialog"
          onClick={({ currentTarget }) => {
            // Safari does not focus a pressed button, and the dialog gives the focus back to what had it.
            currentTarget.focus()
            setIsOpen(true)
          }}
        >
          {WorkspaceIcons.info}
        </Button>
      </Tooltip>
      {isOpen && <RoleInfoDialog slug={slug} role={role} onClose={() => setIsOpen(false)} />}
    </>
  )
}
