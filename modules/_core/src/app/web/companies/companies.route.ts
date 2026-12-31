import { newCompanyRoute } from './creation/creation.route'
import { invitationRoute } from './invitations/invitations.route'
import { companyPickerRoute } from './selection/selection.route'
import { outsideAccountRoute } from './workspace/workspace.account.route'
import { workspaceRoute } from './workspace/workspace.route'

export const companiesRoutes = [
  companyPickerRoute,
  newCompanyRoute,
  invitationRoute,
  outsideAccountRoute,
  workspaceRoute,
] as const
