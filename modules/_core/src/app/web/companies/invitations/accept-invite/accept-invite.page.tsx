import { getRouteApi } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { ExpiredNotice } from './accept-invite.expired'
import { GuestInvitation } from './accept-invite.guest'
import { LostLink } from './accept-invite.lost-link'
import { MemberNotice } from './accept-invite.member'
import { NameStep } from './accept-invite.name-step'
import { OtherEmailNotice } from './accept-invite.other-email'
import { SignedInInvitation } from './accept-invite.signed-in'

const invitationRoute = getRouteApi('/invite/$')

// Which case the link is in, one screen each. The API decides it, for whoever opens it.
export function AcceptInvitePage() {
  const { t } = useTranslation('invite')
  const { token, mine, link } = invitationRoute.useLoaderData()
  useDocumentTitle(t('page.title'))

  switch (link.state) {
    case 'broken':
    case 'invalid':
      return <LostLink state={link.state} />
    case 'expired':
      return <ExpiredNotice link={link} />
    case 'other_email':
      return <OtherEmailNotice link={link} mine={mine} token={token} />
    case 'member':
      return <MemberNotice link={link} mine={mine} />
    case 'open':
      if (!link.hasSession) return <GuestInvitation link={link} token={token} />
      if (link.needsName) return <NameStep company={link.companyName} token={token} />

      return <SignedInInvitation link={link} token={token} />
  }
}
