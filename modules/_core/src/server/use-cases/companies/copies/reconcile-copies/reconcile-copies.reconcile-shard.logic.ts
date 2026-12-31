import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { CompanyCopy, PersonCopy } from '#domain/companies/copy-message'
import { strongestRole } from '#domain/companies/roles/strongest-role/strongest-role'
import { companiesToCopy } from '../../_repo/company-creation.d1.repo'
import { memberRepo } from '../../_repo/member.d1.repo'
import { shardMemberRepo } from '../../_repo/shard-member.d1.repo'
import { unitRepo } from '../../_repo/unit.d1.repo'
import { applyShardCopies } from '../_shared/apply-copies.logic'
import {
  nextWalk,
  type PageQuery,
  type QueryBudget,
  type Walk,
} from '../reconcile-cursor/reconcile-cursor'

// D1 binds at most 100 parameters per query: a page's ids fit in one.
const PAGE = 90
// A page of roots: its read, the companies' read and the write; of members: its read, the read of the
// people and index rows, the copies' write and the index write.
const ROOTS_PAGE_QUERIES = 3
const MEMBERS_PAGE_QUERIES = 4

type Shard = { shardId: string; budget: QueryBudget; start: number }

// One shard's copies against DB_GLOBAL, a page of root units and a page of members in turn, so neither
// takes the whole budget. Each table is walked from `start` to its end and then from its beginning back
// to where it started (reconcile-cursor.ts). Each read is of one database; the comparison is here.
export async function reconcileShard(env: GlobalDbEnv, { shardId, budget, start }: Shard) {
  // The shard's lookup, the first time in an isolate.
  if (!budget.take(1)) return
  let roots: Walk | undefined = { query: { start } }
  let members: Walk | undefined = { query: { start } }
  while (roots || members) {
    let read = false
    if (roots && budget.take(ROOTS_PAGE_QUERIES)) {
      const ids = await reconcileRoots(env, { shardId, query: roots.query })
      roots = nextWalk(roots, { ids, pageSize: PAGE })
      read = true
    }
    if (members && budget.take(MEMBERS_PAGE_QUERIES)) {
      const ids = await reconcileMembers(env, { shardId, query: members.query })
      members = nextWalk(members, { ids, pageSize: PAGE })
      read = true
    }
    // Out of budget: neither page was read.
    if (!read) return
  }
}

// A page of root units: those whose copy is missing or older than their company take its name and logo.
// Answers the ids the page read.
async function reconcileRoots(env: GlobalDbEnv, { shardId, query }: Page) {
  const page = await (await unitRepo(env, shardId)).rootsPage({ ...query, limit: PAGE })
  const companies = await companiesToCopy(
    env,
    page.map(({ tenantId }) => tenantId),
  )
  const copiedAt = new Map(page.map((root) => [root.tenantId, root.copiedAt]))
  const copies: CompanyCopy[] = companies
    .filter((company) => company.shardId === shardId && isBehind(copiedAt.get(company.id), company))
    .map((company) => ({
      kind: 'company',
      shardId,
      tenantId: company.id,
      name: company.name,
      logoKey: company.logoKey,
      changedAt: company.updatedAt,
    }))
  await applyShardCopies(env, { shardId, copies })

  return page.map(({ tenantId }) => tenantId)
}

// A page of members: those whose copy is older than their person take it, and the index row takes the
// member's status and strongest role on the company (its root unit, @id:companies-447-4) where they
// differ (the shard is the source). The owner is left as the only main contact of their company, which a transfer
// writes after the shard (#360). Answers the ids the page read.
async function reconcileMembers(env: GlobalDbEnv, { shardId, query }: Page) {
  const readAt = new Date().toISOString()
  const page = await (await shardMemberRepo(env, shardId)).page({ ...query, limit: PAGE })
  const { people, indexRows, contacts } = await memberRepo(env).peopleAndIndexRows({
    userIds: [...new Set(page.map(({ userId }) => userId))],
    memberIds: page.map(({ id }) => id),
    ownedIds: page.filter(isOwner).map(({ tenantId }) => tenantId),
  })
  const personById = new Map(people.map((person) => [person.id, person]))

  const copies = new Map<string, PersonCopy>()
  for (const member of page) {
    const person = personById.get(member.userId)
    if (!person || !isBehind(member.copiedAt, person)) continue
    copies.set(member.userId, {
      kind: 'person',
      shardId,
      userId: member.userId,
      name: person.name,
      email: person.email,
      avatarKey: person.avatarKey,
      altKey: person.altKey,
      changedAt: person.updatedAt,
    })
  }
  await applyShardCopies(env, { shardId, copies: [...copies.values()] })

  const indexById = new Map(indexRows.map((row) => [row.id, row]))
  // An index row of another company or another person that shares the id is not this member's.
  const indexed = page.flatMap((member) => {
    const row = indexById.get(member.id)

    return row?.tenantId === member.tenantId && row.userId === member.userId
      ? [{ member, row }]
      : []
  })
  const rows = indexed.flatMap(({ member, row }) => {
    const mainRole = strongestRole(member.roleKeys?.split(',') ?? []) ?? null
    if (row.status === member.status && row.mainRole === mainRole) return []

    return [{ ...row, status: member.status, mainRole }]
  })
  const owners = indexed.map(({ member }) => member).filter(isOwner)
  await memberRepo(env).copyFromShard({
    rows,
    contacts: owners.filter((owner) => !isOnlyContact(owner, contacts)),
    readAt,
  })

  return page.map(({ id }) => id)
}

type Holder = { tenantId: string; userId: string }

const isOwner = ({ roleKeys }: { roleKeys: string | null }) =>
  roleKeys?.split(',').includes('owner') ?? false

// Whether the notices of the company go to its owner and to nobody else.
function isOnlyContact({ tenantId, userId }: Holder, contacts: readonly Holder[]) {
  const theirs = contacts.filter((contact) => contact.tenantId === tenantId)

  return theirs.length === 1 && theirs[0]?.userId === userId
}

type Page = { shardId: string; query: PageQuery }

const isBehind = (copiedAt: string | null | undefined, source: { updatedAt: string }) =>
  copiedAt === null || (copiedAt !== undefined && copiedAt < source.updatedAt)
