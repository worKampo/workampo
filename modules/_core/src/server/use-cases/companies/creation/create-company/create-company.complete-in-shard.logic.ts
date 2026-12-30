import { resolveLanguage } from '@workampo/i18n/resolve-language'
import { newId } from '@workampo/server/crypto/uuid'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { personOf } from '../../_repo/company-creation.d1.repo'
import { companyCreationRequestRepo } from '../../_repo/company-creation-request.d1.repo'
import { commitShardCreation, type ShardCreation } from '../../_repo/company-shard-creation.d1.repo'

type Company = { shardId: string; tenantId: string; name: string; memberId: string }

// Writes a company's shard part once its DB_GLOBAL part exists: the root unit with the company's name, the
// owner's member with the copy of the person as it is now, their owner access and the profile. A company
// that already has its root is left alone (commitShardCreation).
export async function completeInShard(
  env: GlobalDbEnv,
  {
    company,
    userId,
    requestId,
    defaultLanguage,
  }: {
    company: Company
    userId: string
    requestId: string
    defaultLanguage: ShardCreation['defaultLanguage']
  },
) {
  const person = await personOf(env, userId)
  if (!person) throw new Error('the creator of a company has no account')

  await commitShardCreation(env, {
    ...company,
    memberAccessId: newId(),
    defaultLanguage,
    userId,
    requestId,
    person,
    at: new Date().toISOString(),
  })
}

// A creation whose shard part never landed is finished by its creator opening it, key or not (#161):
// called on opening a company with no root, by requireMember when the shard member is missing and by
// readContext when it stayed behind. Anyone else completes nothing. Answers whether it completed.
export async function completeForCreator(
  env: GlobalDbEnv,
  { company, userId, requestId }: { company: Company; userId: string; requestId: string },
) {
  const request = await companyCreationRequestRepo(env).findByTenant({
    tenantId: company.tenantId,
    userId,
  })
  if (!request) return false

  await completeInShard(env, {
    company,
    userId,
    requestId,
    // Requests made before the language was kept: the default of ADR-0047.
    defaultLanguage: request.defaultLanguage ?? resolveLanguage(undefined),
  })

  return true
}
