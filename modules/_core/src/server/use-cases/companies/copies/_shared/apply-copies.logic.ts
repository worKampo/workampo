import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { CompanyCopy, CopyMessage, PersonCopy } from '#domain/companies/copy-message'
import { rootCopyRepo } from '../../_repo/root-copy.d1.repo'
import { shardMemberRepo } from '../../_repo/shard-member.d1.repo'

// Writes the copies of one shard: a person's in their members there, a company's in its root unit, with the history
// entry of its change of name. Each write is guarded by the date (only a newer change writes) and names its person or
// company, so a copy never touches another one's rows (ADR-0096). Throws for a shard that does not exist.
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
  if (companies.length) await (await rootCopyRepo(env, shardId)).apply(companies)
}

// The copies grouped by the shard they name.
export function byShard<T extends { shardId: string }>(items: readonly T[]) {
  return Map.groupBy(items, ({ shardId }) => shardId)
}

// A copy that could not be applied, reported with its kind only: never its body nor its ids, which may
// point at personal data. 'unknown' for a body that is not a copy message.
export function reportApplyFailed(kind: CopyMessage['kind'] | 'unknown', error: unknown) {
  console.error(
    JSON.stringify({
      event: 'copies.apply_failed',
      kind,
      error: error instanceof Error ? error.name : 'unknown',
    }),
  )
}
