import { openLinkQueryOptions } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import type { RouterContext } from '../../../_shared/router/_shared/root-route'

// What the link says for whoever opens it. A failure goes to the error page, which offers to try again.
export const loadInvitation = (
  { apiClient, queryClient }: Pick<RouterContext, 'apiClient' | 'queryClient'>,
  token: string,
) => queryClient.fetchQuery(openLinkQueryOptions(apiClient, token))
