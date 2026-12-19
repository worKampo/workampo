import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { CompanyCopy, PersonCopy } from '#domain/companies/copies/copy-message'
import { companiesToCopy } from '../_repo/company-creation.d1.repo'
import { memberRepo } from '../_repo/member.d1.repo'

// The producer of the copy queue (ADR-0096): the person or the company as DB_GLOBAL has it now, one
// message per shard that holds a copy, carrying the value and the date of its change.
export type CopiesEnv = GlobalDbEnv & { COPIES: Queue }

// A queue takes at most 100 messages in one send.
const MESSAGES_PER_SEND = 100

// paid-plan(ADR-0096): Queues on Workers Free allow 10,000 operations a day across all queues, and a
// message costs three (write, read, delete): about 3,300 copies a day, after which sends fail and the
// daily reconcile writes the copies instead.
// Upgrade: on Workers Paid the daily cap is lifted; keep the sends and remove this mark.
async function send(env: CopiesEnv, messages: readonly (PersonCopy | CompanyCopy)[]) {
  for (let i = 0; i < messages.length; i += MESSAGES_PER_SEND)
    await env.COPIES.sendBatch(messages.slice(i, i + MESSAGES_PER_SEND).map((body) => ({ body })))
}

// One message per shard of the person's companies; nothing for a person with no company.
export async function sendPersonCopies(env: CopiesEnv, userId: string) {
  const { person, shardIds } = await memberRepo(env).personWithShards(userId)
  if (!person) return

  await send(
    env,
    shardIds.map((shardId) => ({
      kind: 'person' as const,
      shardId,
      userId,
      name: person.name,
      email: person.email,
      avatarKey: person.avatarKey,
      altKey: person.altKey,
      changedAt: person.updatedAt,
    })),
  )
}

// One message for the company's shard, for its root unit.
export async function sendCompanyCopy(env: CopiesEnv, tenantId: string) {
  const [company] = await companiesToCopy(env, [tenantId])
  if (!company) return

  await send(env, [
    {
      kind: 'company',
      shardId: company.shardId,
      tenantId,
      name: company.name,
      logoKey: company.logoKey,
      changedAt: company.updatedAt,
    },
  ])
}
