import { newCompanyRoute } from './creation/creation.route'
import { invitationRoute } from './invitations/invitations.route'
import { companyPickerRoute } from './selection/selection.route'
import { workspaceRoute } from './workspace/workspace.route'

export const companiesRoutes = [
  companyPickerRoute,
  newCompanyRoute,
  invitationRoute,
  workspaceRoute,
] as const
