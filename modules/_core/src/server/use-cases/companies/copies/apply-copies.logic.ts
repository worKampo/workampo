import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { shardMemberRepo } from '../_repo/shard-member.d1.repo'
import { unitRepo } from '../_repo/unit.d1.repo'
import type { CompanyCopy, CopyMessage, PersonCopy } from './copy-message'

// Writes the copies of one shard: a person's in their members there, a company's in its root unit. Each
// write is guarded by the date (only a newer change writes) and names its person or company, so a copy
// never touches another one's rows (ADR-0096). Throws for a shard that does not exist.
export async function applyShardCopies(
  env: GlobalDbEnv,
  { shardId, copies }: { shardId: string; copies: readonly CopyMessage[] },
) {
  const people = copies.filter(
    (copy): copy is PersonCopy => copy.kind === 'person' && copy.shardId === shardId,
  )
  const companies = copies.filter(
    (copy): copy is CompanyCopy => copy.kind === 'company' && copy.shardId === shardId,
  )

  if (people.length) await (await shardMemberRepo(env, shardId)).applyPersonCopies(people)
  if (companies.length) await (await unitRepo(env, shardId)).applyRootCopies(companies)
}

// The copies grouped by the shard they name.
export function byShard<T extends { shardId: string }>(items: readonly T[]) {
  return Map.groupBy(items, ({ shardId }) => shardId)
}
