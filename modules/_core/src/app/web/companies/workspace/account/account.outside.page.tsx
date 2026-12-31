import { BarScreen } from '@workampo/ui/layout'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { CardScreenAccount } from '../../../_shared/account-menu/account-menu.card-screen-account'
import { useLegalText } from '../../../_shared/legal-text'
import { AccountContent } from './account.content'

// Mi cuenta with no company open: also for whoever is in none.
export function AccountOutsidePage() {
  const signOut = useAccountSignOut()
  const legal = useLegalText()

  return (
    <BarScreen actions={<CardScreenAccount signOut={signOut} />} legal={legal}>
      <AccountContent />
    </BarScreen>
  )
}
