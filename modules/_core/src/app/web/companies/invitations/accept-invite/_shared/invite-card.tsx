import { Avatar } from '@workampo/ui/content'
import { CardScreen } from '@workampo/ui/layout'
import type { ReactNode } from 'react'
import { useAccountSignOut } from '../../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { CardScreenAccount } from '../../../../_shared/account-menu/account-menu.card-screen-account'
import { LanguageSelect, useLanguageSelect } from '../../../../_shared/language-select'
import { CardHeading } from '../../../../_shared/layout/_shared/card-heading'
import { useLegalText } from '../../../../_shared/legal-text'

// The card of every case: the company of the link and what happened. A link that names no company has what happened as
// its title. `account`: the bar shows whose session it is instead of the language.
export function InviteCard({
  company,
  heading,
  account = false,
  focusTitle = false,
  children,
}: {
  company?: string
  heading?: ReactNode
  account?: boolean
  focusTitle?: boolean
  children: ReactNode
}) {
  const legal = useLegalText(!account)

  return (
    <CardScreen
      title={company === undefined ? heading : <bdi>{company}</bdi>}
      {...(company !== undefined && {
        titleAvatar: <Avatar kind="company" name={company} size="lg" />,
      })}
      focusTitle={focusTitle}
      actions={account ? <Account /> : <Language />}
      legal={legal}
    >
      {company !== undefined && heading && <CardHeading>{heading}</CardHeading>}
      {children}
    </CardScreen>
  )
}

function Account() {
  return <CardScreenAccount signOut={useAccountSignOut()} />
}

function Language() {
  return <LanguageSelect {...useLanguageSelect()} />
}
