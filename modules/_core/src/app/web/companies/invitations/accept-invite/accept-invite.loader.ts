import { redirect } from '@tanstack/react-router'
import { openLinkQueryOptions } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { takeInvitation } from '../../../_shared/invitation-way-back'
import type { RouterContext } from '../../../_shared/router/_shared/router-context'

// What the link says for whoever opens it. A failure goes to the error page, which offers to try again.
export function loadInvitation(
  { apiClient, queryClient, browser }: Pick<RouterContext, 'apiClient' | 'queryClient' | 'browser'>,
  token: string,
) {
  // Back from Google with no link in the address: the one this tab kept.
  const kept = token ? undefined : takeInvitation(browser.storage)
  if (kept) throw redirect({ href: kept, replace: true })

  return queryClient.fetchQuery(openLinkQueryOptions(apiClient, token))
}
