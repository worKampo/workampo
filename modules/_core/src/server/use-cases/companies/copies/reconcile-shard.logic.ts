import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { strongestRole } from '#domain/companies/roles/strongest-role'
import { copySourceRepo } from '../../_shared/_repo/copy-source.d1.repo'
import { memberRepo } from '../_repo/member.d1.repo'
import { shardMemberRepo } from '../_repo/shard-member.d1.repo'
import { unitRepo } from '../_repo/unit.d1.repo'
import { applyShardCopies } from './apply-copies.logic'
import type { CompanyCopy, PersonCopy } from './copy-message'

// paid-plan(ADR-0096): D1 Free allows 50 queries per Worker invocation (a batch counts as one), shared
// by the daily cron's tasks (1 to expire counters, 18 to purge creation requests): the reconcile of the
// copies takes 28 and stops when they run out. Every run starts over, so in a shard with more than some
// 270 members or 360 companies the rows after those are not reconciled.
// Upgrade: on Workers Paid (1,000 queries per invocation), raise RECONCILE_QUERIES.
const RECONCILE_QUERIES = 28

export type QueryBudget = { take: (queries: number) => boolean }

// Spends queries from what the run has left; false, spending nothing, when they do not fit.
export function queryBudget(total = RECONCILE_QUERIES): QueryBudget {
  let left = total

  return {
    take: (queries) => {
      if (queries > left) return false
      left -= queries

      return true
    },
  }
}

// D1 binds at most 100 parameters per query: a page's ids fit in one.
const PAGE = 90
// A page of roots: its read, the companies' read and the write; of members: its read, the read of the
// people and index rows, the copies' write and the index write.
const ROOTS_PAGE_QUERIES = 3
const MEMBERS_PAGE_QUERIES = 4

type Shard = { shardId: string; budget: QueryBudget }

// One shard's copies against DB_GLOBAL, a page of root units and a page of members in turn, so neither
// takes the whole budget. Each read is of one database; the comparison is here.
export async function reconcileShard(env: GlobalDbEnv, { shardId, budget }: Shard) {
  // The shard's lookup, the first time in an isolate.
  if (!budget.take(1)) return
  let roots: string | undefined = ''
  let members: string | undefined = ''
  while (roots !== undefined || members !== undefined) {
    const rootsBefore: string | undefined = roots
    const membersBefore: string | undefined = members
    if (roots !== undefined && budget.take(ROOTS_PAGE_QUERIES))
      roots = await reconcileRoots(env, { shardId, after: roots })
    if (members !== undefined && budget.take(MEMBERS_PAGE_QUERIES))
      members = await reconcileMembers(env, { shardId, after: members })
    // Out of budget: neither page was read.
    if (roots === rootsBefore && members === membersBefore) return
  }
}

// A page of root units: those whose copy is missing or older than their company take its name and logo.
// Answers the cursor of the next page, or undefined after the last.
async function reconcileRoots(
  env: GlobalDbEnv,
  { shardId, after }: Page,
): Promise<string | undefined> {
  const page = await (await unitRepo(env, shardId)).rootsPage({ after, limit: PAGE })
  const companies = await copySourceRepo(env).companies(page.map(({ tenantId }) => tenantId))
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

  return next(page.map(({ tenantId }) => tenantId))
}

// A page of members: those whose copy is older than their person take it, and the index row takes the
// member's status and strongest role on the root where they differ (the shard is the source).
async function reconcileMembers(
  env: GlobalDbEnv,
  { shardId, after }: Page,
): Promise<string | undefined> {
  const page = await (await shardMemberRepo(env, shardId)).page({ after, limit: PAGE })
  const { people, memberships } = await copySourceRepo(env).peopleAndMemberships({
    userIds: [...new Set(page.map(({ userId }) => userId))],
    memberIds: page.map(({ id }) => id),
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

  const indexById = new Map(memberships.map((row) => [row.id, row]))
  const indexCopies = page.flatMap((member) => {
    const row = indexById.get(member.id)
    if (row?.tenantId !== member.tenantId || row.userId !== member.userId) return []
    const mainRole = strongestRole(member.roleKeys?.split(',') ?? []) ?? null
    if (row.status === member.status && row.mainRole === mainRole) return []

    return [{ ...row, status: member.status, mainRole }]
  })
  await memberRepo(env).copyFromShard(indexCopies)

  return next(page.map(({ id }) => id))
}

type Page = { shardId: string; after: string }

const isBehind = (copiedAt: string | null | undefined, source: { updatedAt: string }) =>
  copiedAt === null || (copiedAt !== undefined && copiedAt < source.updatedAt)

const next = (ids: readonly string[]) => (ids.length < PAGE ? undefined : ids.at(-1))
