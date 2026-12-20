import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  canManage,
  canManageInside,
  type UnitAssignment,
} from '#domain/companies/units/manage-units'
import type { ParsedText } from '#domain/companies/units/unit-name'
import { assignmentRepo } from '../_repo/assignment.d1.repo'
import { CompaniesError } from '../errors'
import type { CompanyVariables } from '../require-member.middleware'

export type Company = CompanyVariables['company']

// What the caller may do in the tree. `manage`: rename or move the unit. `manageInside`: create inside it
// and see its accesses.
export type Scope = {
  manage: (unitPath: string) => boolean
  manageInside: (unitPath: string) => boolean
}

// The caller's scope, from their assignments on active units, read once per request (core.units.manage
// until can() exists).
export async function callerScope(env: GlobalDbEnv, company: Company): Promise<Scope> {
  const rows = await (await assignmentRepo(env, company.shardId)).ofMember({
    tenantId: company.tenantId,
    memberId: company.memberId,
  })
  const assignments: UnitAssignment[] = rows.filter((row) => row.unitIsActive)

  return {
    manage: (unitPath) => canManage(assignments, unitPath),
    manageInside: (unitPath) => canManageInside(assignments, unitPath),
  }
}

// A unit of the company: one of another company and a missing one are the same 404.
export function found<T>(unit: T | undefined): T {
  if (unit === undefined) throw new CompaniesError('companies.not_found')

  return unit
}

export const unitIn = <T extends { id: string }>(units: readonly T[], id: string): T =>
  found(units.find((unit) => unit.id === id))

// The siblings a name is checked against. Only the root has no name, and the root is nobody's sibling.
export const named = (units: readonly { id: string; name: string | null }[]) =>
  units.flatMap(({ id, name }) => (name === null ? [] : [{ id, name }]))

export function allow(allowed: boolean) {
  if (!allowed) throw new CompaniesError('companies.forbidden')
}

// A name or kind the domain accepts, or the 400 of any invalid input.
export function textOf(parsed: ParsedText): string {
  if (!parsed.ok) throw new CompaniesError('companies.invalid_request')

  return parsed.value
}

// When the write happened, for `updated_at`.
export const now = () => new Date().toISOString()
