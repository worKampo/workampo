import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type CopyMessage, parseCopyMessage } from '#domain/companies/copy-message'
import { deadLetterRepo } from '../../../_shared/_repo/dead-letter.d1.repo'
import { applyShardCopies, reportApplyFailed } from '../_shared/apply-copies.logic'

type Env = GlobalDbEnv & { ENVIRONMENT: string }

// The consumer of `copies-<env>` and of its dead-letter queue `copies-dlq-<env>` (ADR-0096), told apart
// by their exact names. Nothing here logs a message body: it may hold personal data.
export async function consumeCopies(batch: MessageBatch<unknown>, env: Env) {
  if (batch.queue === `copies-dlq-${env.ENVIRONMENT}`) return storeDeadLetters(batch, env)
  if (batch.queue !== `copies-${env.ENVIRONMENT}`) throw new Error('not a queue of the copies')

  // Each message on its own: one that cannot be applied (a malformed body, an unknown shard) is retried,
  // and the rest of its batch is applied and acked. A repeated or late one writes nothing and is acked.
  for (const message of batch.messages) {
    let kind: CopyMessage['kind'] | 'unknown' = 'unknown'
    try {
      const copy = parseCopyMessage(message.body)
      kind = copy.kind
      await applyShardCopies(env, { shardId: copy.shardId, copies: [copy] })
      message.ack()
    } catch (error) {
      reportApplyFailed(kind, error)
      message.retry()
    }
  }
}

// A message past its retries is kept in DB_GLOBAL, because Queues Free keeps it one day; the daily
// reconcile replays it.
async function storeDeadLetters(batch: MessageBatch<unknown>, env: Env) {
  const createdAt = new Date().toISOString()
  await deadLetterRepo(env).store(
    batch.messages.map((message) => ({
      id: message.id,
      queue: batch.queue,
      body: JSON.stringify(message.body) ?? 'null',
      attempts: message.attempts,
      createdAt,
    })),
  )
  for (const message of batch.messages) message.ack()
}
