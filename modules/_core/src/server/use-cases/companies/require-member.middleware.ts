import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { requestIdOf } from '@workampo/server/http/request-id'
import { createMiddleware } from 'hono/factory'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { hasAccess } from '#domain/companies/units/has-access/has-access'
import { resolveTenant } from '../_shared/tenancy/resolve-tenant/resolve-tenant'
import type { SessionVariables } from '../access/require-session.middleware'
import type { AppEnv } from '../env'
import { memberRepo } from './_repo/member.d1.repo'
import { unitRepo } from './_repo/unit.d1.repo'
import { completeForCreator } from './creation/create-company/create-company.complete-in-shard.logic'
import { CompaniesError } from './errors'
import { readMemberPermissions } from './member-permissions'

export type CompanyVariables = {
  company: {
    tenantId: string
    slug: string
    name: string
    altKey: string | null
    shardId: string
    // Of its row in DB_GLOBAL, which holds the name.
    version: number
    memberId: string
  }
  // The caller's permissions in the company, read on every request: what can() receives (#591).
  permissions: MemberPermissions
}

type Company = CompanyVariables['company']
// `requestId`: what the caller completes here is written in the history as of this request.
type Caller = { company: Company; userId: string; requestId: string }

// Runs after requireSession. Every refusal is the same 404, so a caller cannot tell a foreign company from a missing one.
// Two reads (#591): the index in DB_GLOBAL finds the company and its shard; then one batch in the shard reads the
// member, the source of its status, which must be there and active too (ADR-0095 point 9), with its accesses.
const guard = ({ needsAccess }: { needsAccess: boolean }) =>
  createMiddleware<{
    Bindings: AppEnv['Bindings']
    Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables
  }>(async (c, next) => {
    const slug = resolveTenant(c.req.url, {
      mode: c.var.env.TENANT_ROUTING,
      hostSuffix: c.var.env.TENANT_HOST_SUFFIX,
    })
    const { userId } = c.var.session
    const company = slug
      ? await memberRepo(c.env).findActiveMembership({ slug, userId })
      : undefined
    if (!company) throw new CompaniesError('companies.not_found')

    const caller = { company, userId, requestId: requestIdOf(c) }
    c.set('permissions', await requirePermissions(c.env, { ...caller, needsAccess }))
    c.set('company', company)
    await next()
  })

export const requireMember = guard({ needsAccess: true })

// Also lets in a member with no access on a unit that is on, for what is theirs and not the company's: leaving it (#768).
export const requireAnyMember = guard({ needsAccess: false })

// The permissions of the active member the index pointed at, or undefined.
async function activePermissions(
  env: GlobalDbEnv,
  { company, userId }: { company: Company; userId: string },
) {
  const { tenantId, shardId, memberId } = company
  const read = await readMemberPermissions(env, { tenantId, shardId, userId })

  return read?.memberId === memberId && read.permissions.status === 'active'
    ? read.permissions
    : undefined
}

// The caller's permissions, read once. The root and the member land in one batch, so only a member that is not there
// or not active may be a half-created company (its shard batch never landed): only then is the root checked, and
// without it the creator completes it here and enters (#161); anyone else gets the 404 and completes nothing. A
// member left behind by a lost batch is admitted, and readContext completes that company for its creator.
// A member is let in while one of their accesses is on a unit that is on. With none, 403 with the company's
// name, so the page can say they no longer have access there. A company with no root is half created: it keeps
// its own path.
async function requirePermissions(
  env: GlobalDbEnv,
  { needsAccess, ...caller }: Caller & { needsAccess: boolean },
) {
  const { company } = caller
  const hasRoot = async () => (await unitRepo(env, company.shardId)).hasRoot(company.tenantId)
  const permissions =
    (await activePermissions(env, caller)) ?? (await completed(env, { ...caller, hasRoot }))
  if (!needsAccess || hasAccess(permissions.accesses) || !(await hasRoot())) return permissions
  // The root, the creator's member and access are written in one batch: a root seen now that was not there
  // at the first read brings the access with it, so the refusal reads once more.
  const again = await activePermissions(env, caller)
  if (again && hasAccess(again.accesses)) return again

  throw new CompaniesError('companies.no_access', { fields: { company: company.name } })
}

// A member not there or not active: the creator of a half-created company completes it and reads again; anyone
// else, or a company with its root, is the 404.
async function completed(
  env: GlobalDbEnv,
  { hasRoot, ...caller }: Caller & { hasRoot: () => Promise<boolean> },
) {
  const permissions =
    !(await hasRoot()) && (await completeForCreator(env, caller))
      ? await activePermissions(env, caller)
      : undefined
  if (!permissions) throw new CompaniesError('companies.not_found')

  return permissions
}
