import type { ParsedText } from '#domain/_shared/person-text/person-text'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import {
  type UnitRequest,
  unitVerdict,
} from '#domain/companies/permissions/unit-verdict/unit-verdict'
import { coreModule } from '#module'
import { CompaniesError } from '../errors'
import type { CompanyVariables } from '../require-member.middleware'

export type Company = CompanyVariables['company']

const MANAGE_UNITS = coreModule.actions['core.units.manage']
const VIEW_MEMBERS = coreModule.actions['core.members.view']

// What each units route asks (#592). Rename, move, deactivate or reactivate the unit, which every member sees in
// the tree: 403 when not.
export const manageUnit = (unitPath: string): UnitRequest => ({
  action: MANAGE_UNITS,
  unitPath,
  on: 'unit',
  seenBy: 'every-member',
})

// Create inside the unit, or move something into it: 403 when not.
export const manageInside = (unitPath: string): UnitRequest => ({
  action: MANAGE_UNITS,
  unitPath,
  on: 'inside',
  seenBy: 'every-member',
})

// See the unit's people and accesses: outside the caller's branches they do not exist (404), and a role that
// sees them nowhere gets 403 (decision 3 of #74).
export const seePeople = (unitPath: string): UnitRequest => ({
  action: VIEW_MEMBERS,
  unitPath,
  on: 'unit',
  seenBy: 'holders',
})

// What the caller may do in the tree, from the access requireMember read for this request: no read of its own.
export type Scope = {
  allows: (request: UnitRequest) => boolean
  // Throws the route's 403 or 404 unless the request is allowed.
  require: (request: UnitRequest) => void
}

const REFUSALS = {
  forbidden: 'companies.forbidden',
  not_found: 'companies.not_found',
} as const

export function callerScope(permissions: MemberPermissions): Scope {
  return {
    allows: (request) => unitVerdict(permissions, request) === 'allowed',
    require: (request) => {
      const verdict = unitVerdict(permissions, request)
      if (verdict !== 'allowed') throw new CompaniesError(REFUSALS[verdict])
    },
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

// A name or kind the domain accepts, or the 400 of any invalid input.
export function textOf(parsed: ParsedText): string {
  if (!parsed.ok) throw new CompaniesError('companies.invalid_request')

  return parsed.value
}

// When the write happened, for `updated_at`.
export const now = () => new Date().toISOString()
