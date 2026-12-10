import { resolveLanguage } from '@workampo/i18n/resolve-language'
import { newId } from '@workampo/server/crypto/uuid'
import type { GlobalDbEnv } from '../../../_shared/db/global-db-env'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { commitShardCreation } from '../../_repo/company-creation.d1.repo'
import { companyCreationRequestRepo } from '../../_repo/company-creation-request.d1.repo'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

const ROLES_BY_STRENGTH = ['owner', 'admin', 'member', 'viewer'] as const

export async function readContext(
  env: GlobalDbEnv,
  { company, userId }: { company: Company; userId: string },
) {
  const context = (await read(env, company)) ?? (await completeForCreator(env, { company, userId }))
  if (!context) throw new CompaniesError('companies.not_found')

  return context
}

async function read(env: GlobalDbEnv, { tenantId, slug, name, shardId, memberId }: Company) {
  // The root unit's id is the company's id.
  const assigned = await (await assignmentRepo(env, shardId)).rolesOnUnit({
    tenantId,
    memberId,
    unitId: tenantId,
  })
  // shortcut: until can() in PRD #71
  const role = ROLES_BY_STRENGTH.find((key) => assigned.some(({ roleKey }) => roleKey === key))
  if (!role) return undefined

  const defaultLanguage = await (await companyProfileRepo(env, shardId)).findDefaultLanguage(
    tenantId,
  )
  if (!defaultLanguage) return undefined

  return { name, slug, role, defaultLanguage }
}

// A creation whose shard part never landed is finished by its creator opening it, key or not (#161).
// commitShardCreation skips a company that has its root, so nothing removed since comes back.
async function completeForCreator(
  env: GlobalDbEnv,
  { company, userId }: { company: Company; userId: string },
) {
  const request = await companyCreationRequestRepo(env).findByTenant({
    tenantId: company.tenantId,
    userId,
  })
  if (!request) return undefined

  await commitShardCreation(env, {
    shardId: company.shardId,
    tenantId: company.tenantId,
    memberId: company.memberId,
    assignmentId: newId(),
    // Requests made before the language was kept: the default of ADR-0047.
    defaultLanguage: request.defaultLanguage ?? resolveLanguage(undefined),
    userId,
    at: new Date().toISOString(),
  })

  return read(env, company)
}
