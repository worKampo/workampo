import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  adminsOf,
  type MemberAccess,
  peopleCount,
} from '#domain/companies/units/unit-access/unit-access'
import { kindOf } from '#domain/companies/units/unit-kind/unit-kind'
import { isInside, isRootPath, pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { memberAccessRepo } from '../_repo/member-access.d1.repo'
import type { unitTreeRepo } from '../_repo/units/unit-tree.d1.repo'
import { activeHolders, type Holder, memberAccessesOf, namesOf } from './units.unit-people.logic'
import {
  type Company,
  manageInside,
  manageUnit,
  type Scope,
  seePeople,
  unitIn,
} from './units.unit-scope.logic'

export type Unit = Awaited<ReturnType<Awaited<ReturnType<typeof unitTreeRepo>>['list']>>[number]

// A row of the tree. The accesses (people, admins, hasAdmin) go only on the rows where the caller sees
// the people (core.members.view): to anyone else, who has access is not theirs to see.
export type UnitRow = {
  id: string
  parentId: string | null
  name: string
  // The key of a core type, or the text of one of the company's own.
  kind: string
  code: string | null
  isActive: boolean
  isRoot: boolean
  // What a change of the unit sends back, so it is refused when the unit has changed since.
  version: number
  logoKey?: string
  people?: number
  admins?: { name: string }[]
  hasAdmin?: boolean
  // The nearest unit above that holds an administrator, when this unit has none of its own (never the
  // company: its administrators are not counted).
  adminFrom?: string
  manage: boolean
  manageInside: boolean
}

export type Tree = { units: Unit[]; holders: Holder[] }

// The company's whole tree and every access in it, in one batch.
export async function readTree(env: GlobalDbEnv, company: Company): Promise<Tree> {
  const { tenantId, shardId } = company

  // The root's id is the company's id.
  return (await memberAccessRepo(env, shardId)).tree({ tenantId, rootPath: pathOf('', tenantId) })
}

export const activeIds = (units: readonly Unit[]) =>
  new Set(units.filter((unit) => unit.isActive).map((unit) => unit.id))

// Depth first, each parent before what it holds and siblings by name.
function inTreeOrder(units: readonly Unit[]): Unit[] {
  const children = new Map<string | null, Unit[]>()
  for (const unit of units) {
    const siblings = children.get(unit.parentId)
    if (siblings) siblings.push(unit)
    else children.set(unit.parentId, [unit])
  }
  const ordered: Unit[] = []
  const visit = (parentId: string | null) => {
    const siblings = (children.get(parentId) ?? []).sort((a, b) =>
      (a.name ?? '').localeCompare(b.name ?? '', 'es'),
    )
    for (const unit of siblings) {
      ordered.push(unit)
      visit(unit.id)
    }
  }
  visit(null)

  return ordered
}

type RowContext = {
  company: Company
  scope: Scope
  accesses: readonly MemberAccess[]
  names: ReadonlyMap<string, string>
  unitNames: ReadonlyMap<string, string>
}

const ADMIN_ROLES: readonly string[] = ['owner', 'admin']

// The name of the nearest unit above `path` with an administrator on it, when none is on the unit itself.
function adminSource(
  path: string,
  { accesses, unitNames }: Pick<RowContext, 'accesses' | 'unitNames'>,
): string | undefined {
  const admin = (row: MemberAccess) =>
    ADMIN_ROLES.includes(row.roleKey) && !isRootPath(row.unitPath)
  if (accesses.some((row) => admin(row) && row.unitPath === path)) return undefined
  const above = accesses
    .filter((row) => admin(row) && isInside(path, row.unitPath))
    .map((row) => row.unitPath)
    .sort((a, b) => b.length - a.length)[0]

  return above === undefined ? undefined : unitNames.get(above)
}

function rowOf(unit: Unit, { company, scope, accesses, names, unitNames }: RowContext): UnitRow {
  const isRoot = unit.parentId === null
  const row: UnitRow = {
    id: unit.id,
    parentId: unit.parentId,
    // The root's own name is a copy of the company's, which arrives a moment after a change: its source is here.
    name: isRoot ? company.name : (unit.name ?? ''),
    kind: isRoot ? unit.kind : kindOf(unit.kind),
    code: unit.altKey,
    isActive: unit.isActive,
    isRoot,
    version: unit.version,
    ...(isRoot && unit.logoKey && { logoKey: unit.logoKey }),
    manage: scope.allows(manageUnit(unit.path)),
    manageInside: scope.allows(manageInside(unit.path)),
  }
  if (!scope.allows(seePeople(unit.path))) return row
  const admins = adminsOf(unit.path, accesses)
    .map((memberId) => ({ name: names.get(memberId) ?? '' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const adminFrom = adminSource(unit.path, { accesses, unitNames })

  return {
    ...row,
    people: peopleCount(unit.path, accesses),
    admins,
    hasAdmin: admins.length > 0,
    ...(adminFrom !== undefined && { adminFrom }),
  }
}

// Every row, root first, and the figures over the units without the root. «Without administrator»
// counts only the active rows whose accesses the caller sees, so it matches what the filter shows.
export function rowsOf(tree: Tree, { company, scope }: { company: Company; scope: Scope }) {
  const holders = activeHolders(tree.holders, activeIds(tree.units))
  const unitNames = new Map(tree.units.map((unit) => [unit.path, unit.name ?? company.name]))
  const context = {
    company,
    scope,
    accesses: memberAccessesOf(holders),
    names: namesOf(holders),
    unitNames,
  }
  const rows = inTreeOrder(tree.units).map((unit) => rowOf(unit, context))
  const units = rows.filter((row) => !row.isRoot)
  const active = units.filter((row) => row.isActive)

  return {
    rows,
    counts: {
      active: active.length,
      noAdmin: active.filter((row) => row.hasAdmin === false).length,
      off: units.length - active.length,
      all: units.length,
    },
  }
}

// The row of one unit after a write, read again as the list would give it.
export async function rowIn(
  env: GlobalDbEnv,
  { company, scope, id }: { company: Company; scope: Scope; id: string },
) {
  const { rows } = rowsOf(await readTree(env, company), { company, scope })

  return unitIn(rows, id)
}
