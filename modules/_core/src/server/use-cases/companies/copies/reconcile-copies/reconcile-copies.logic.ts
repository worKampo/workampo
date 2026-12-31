import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type CopyMessage, parseCopyMessage } from '#domain/companies/copy-message'
import { deadLetterRepo } from '../../../_shared/_repo/dead-letter.d1.repo'
import { shardIds } from '../../../_shared/_repo/shard.d1.repo'
import { applyShardCopies, byShard, reportApplyFailed } from '../_shared/apply-copies.logic'
import {
  cappedBudget,
  dayPlan,
  type QueryBudget,
  queryBudget,
  RECONCILE_QUERIES,
  startOfDay,
} from '../reconcile-cursor/reconcile-cursor'
import { reconcileShard } from './reconcile-copies.reconcile-shard.logic'

const KEEP_MS = 7 * 24 * 60 * 60 * 1000
const LETTERS_PER_PAGE = 50
// The replay takes at most this share of the run's queries, so letters that keep failing never leave the
// shards without any.
const REPLAY_SHARE = 1 / 4

// The daily safety net of the copies (ADR-0096), from scheduled(): (1) replays the stored dead letters,
// deleting each one applied, and deletes those older than 7 days, logging only how many; (2) brings up to
// date every root unit and member copy older than its source in DB_GLOBAL, sent or not; (3) copies each
// shard member's status and main role into its index row where they differ. `spent` is what finishing
// removals, before it, took from its queries (#414). `queries` and `start` (where each table's walk begins, a
// fraction of its rows) are the run's own unless a test gives them.
export async function reconcileCopies(env: GlobalDbEnv, run: Run) {
  const { now, spent = 0, queries = RECONCILE_QUERIES - spent, start = startOfDay(now) } = run
  const budget = queryBudget(queries)
  if (!budget.take(1)) return
  const shards = await shardIds(env)

  // Of the whole run, `spent` too: a day that finishes removals still has room to replay a shard's letters.
  const replay = cappedBudget(budget, Math.floor((queries + spent) * REPLAY_SHARE))
  await replayDeadLetters(env, { now, budget: replay, shards })
  const { order, rowStart } = dayPlan(shards, start)
  for (const shardId of order) await reconcileShard(env, { shardId, budget, start: rowStart })
}

async function replayDeadLetters(env: GlobalDbEnv, { now, budget, shards }: Context) {
  const letters = deadLetterRepo(env)
  const before = new Date(now.getTime() - KEEP_MS).toISOString()
  let after = ''
  let dropped = 0

  // A page costs its read and the discard, plus each shard's lookup and its two writes at most.
  while (budget.take(2)) {
    const page = await letters.page({ after, limit: LETTERS_PER_PAGE })
    const applied = await applyLetters(env, { letters: page, budget, shards })
    dropped += await letters.discard({ applied, before })
    const last = page.at(-1)
    if (!last || page.length < LETTERS_PER_PAGE) break
    after = last.id
  }

  if (dropped)
    console.info(JSON.stringify({ event: 'copies.dead_letters_dropped', count: dropped }))
}

// Answers the ids of the letters applied. A letter that is not a copy message, or whose shard fails or
// does not exist, stays for the next run; its body is never logged. A shard that does not exist costs no
// query, so its letters never take the place of the others.
async function applyLetters(
  env: GlobalDbEnv,
  { letters, budget, shards }: Omit<Context, 'now'> & { letters: readonly Letter[] },
) {
  const copies: (CopyMessage & { letterId: string })[] = []
  for (const { id, body } of letters) {
    try {
      copies.push({ ...parseCopyMessage(JSON.parse(body)), letterId: id })
    } catch (error) {
      // Kept until it is older than 7 days.
      reportApplyFailed('unknown', error)
    }
  }

  const applied: string[] = []
  for (const [shardId, ofShard] of byShard(copies)) {
    const kinds = new Set(ofShard.map((copy) => copy.kind))
    if (!shards.includes(shardId)) {
      for (const kind of kinds) reportApplyFailed(kind, new UnknownShardError())
      continue
    }
    // One more for a renamed company: whether its history already has the entry.
    const isRenamed = ofShard.some((copy) => copy.kind === 'company' && copy.renamed)
    if (!budget.take(isRenamed ? 4 : 3)) break
    try {
      await applyShardCopies(env, { shardId, copies: ofShard })
      applied.push(...ofShard.map(({ letterId }) => letterId))
    } catch (error) {
      // Kept until it is older than 7 days.
      for (const kind of kinds) reportApplyFailed(kind, error)
    }
  }

  return applied
}

class UnknownShardError extends Error {
  override name = 'UnknownShardError'
}

type Letter = { id: string; body: string }
type Context = { now: Date; budget: QueryBudget; shards: readonly string[] }
type Run = { now: Date; spent?: number; queries?: number; start?: number }
