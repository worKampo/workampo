import type { ReactNode } from 'react'
import { RecordLink } from '../../../../../web/_shared/record/_shared/record-link'

// A name that opens the record of its account, over the list of the accounts of that company.
export function UsersLink({
  companyId,
  userId,
  whole = false,
  children,
}: {
  companyId: string
  userId: string
  whole?: boolean
  children: ReactNode
}) {
  return (
    <RecordLink
      // The typed addresses are the app's, which has no such page.
      to={'/users' as string}
      search={{ 'f.company': companyId, user: userId } as never}
      whole={whole}
    >
      {children}
    </RecordLink>
  )
}
