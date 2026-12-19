import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { deadLetterRepo } from '../../_shared/_repo/dead-letter.d1.repo'
import { shardIds } from '../../_shared/_repo/shard.d1.repo'
import { applyShardCopies, byShard } from './apply-copies.logic'
import { type CopyMessage, parseCopyMessage } from './copy-message'
import { type QueryBudget, queryBudget, reconcileShard } from './reconcile-shard.logic'

const KEEP_MS = 7 * 24 * 60 * 60 * 1000
const LETTERS_PER_PAGE = 50

// The daily safety net of the copies (ADR-0096), from scheduled(): (1) replays the stored dead letters,
// deleting each one applied, and deletes those older than 7 days, logging only how many; (2) brings up to
// date every root unit and member copy older than its source in DB_GLOBAL, sent or not; (3) copies each
// shard member's status and main role into its index row where they differ.
export async function reconcileCopies(env: GlobalDbEnv, now: Date) {
  const budget = queryBudget()
  if (!budget.take(1)) return
  const shards = await shardIds(env)

  await replayDeadLetters(env, { now, budget })
  for (const shardId of shards) await reconcileShard(env, { shardId, budget })
}

async function replayDeadLetters(env: GlobalDbEnv, { now, budget }: Context) {
  const letters = deadLetterRepo(env)
  const before = new Date(now.getTime() - KEEP_MS).toISOString()
  let after = ''
  let dropped = 0

  // A page costs its read and the discard, plus each shard's lookup and its two writes at most.
  while (budget.take(2)) {
    const page = await letters.page({ after, limit: LETTERS_PER_PAGE })
    const applied = await applyLetters(env, { letters: page, budget })
    dropped += await letters.discard({ applied, before })
    const last = page.at(-1)
    if (!last || page.length < LETTERS_PER_PAGE) break
    after = last.id
  }

  if (dropped)
    console.info(JSON.stringify({ event: 'copies.dead_letters_dropped', count: dropped }))
}

// Answers the ids of the letters applied. A letter that is not a copy message, or whose shard fails, stays
// for the next run; its body is never logged.
async function applyLetters(
  env: GlobalDbEnv,
  { letters, budget }: { letters: readonly { id: string; body: string }[]; budget: QueryBudget },
) {
  const copies: (CopyMessage & { letterId: string })[] = []
  for (const { id, body } of letters) {
    try {
      copies.push({ ...parseCopyMessage(JSON.parse(body)), letterId: id })
    } catch {
      // Kept until it is older than 7 days.
    }
  }

  const applied: string[] = []
  for (const [shardId, ofShard] of byShard(copies)) {
    if (!budget.take(3)) break
    try {
      await applyShardCopies(env, { shardId, copies: ofShard })
      applied.push(...ofShard.map(({ letterId }) => letterId))
    } catch {
      // Kept until it is older than 7 days.
    }
  }

  return applied
}

type Context = { now: Date; budget: QueryBudget }
