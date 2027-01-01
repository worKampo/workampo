import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { firstStepsRepo } from '../../_repo/history/first-steps.d1.repo'
import { requireCompanyEdit } from '../../require-company-edit'
import type { CompanyVariables } from '../../require-member.middleware'

type Asked = { company: CompanyVariables['company']; permissions: MemberPermissions }
type FirstStep = {
  key: 'review_company' | 'organize_structure' | 'invite_team'
  isDone: boolean
}

// The first steps of a new company, in their order, each done once it has happened. They are the company's, not each
// person's, and only who runs the whole company reads them.
export async function readFirstSteps(
  env: GlobalDbEnv,
  { company, permissions }: Asked,
): Promise<{ items: FirstStep[] }> {
  requireCompanyEdit(permissions, company.tenantId)

  const steps = await firstStepsRepo(env, company.shardId)
  const { isReviewed, isOrganized, hasTeam } = await steps.read(company)

  return {
    items: [
      { key: 'review_company', isDone: isReviewed },
      { key: 'organize_structure', isDone: isOrganized },
      { key: 'invite_team', isDone: hasTeam },
    ],
  }
}
