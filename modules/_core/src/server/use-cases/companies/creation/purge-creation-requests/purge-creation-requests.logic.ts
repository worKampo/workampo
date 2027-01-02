import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { companyCreationRequestRepo } from '../../_repo/company-creation-request.d1.repo'
import { unitRepo } from '../../_repo/unit.d1.repo'

type Env = GlobalDbEnv
type Request = { tenantId: string; shardId: string; status: string }

const KEEP_MS = 7 * 24 * 60 * 60 * 1000 // the person, 2026-12-03 (#162)
const LIVE = ['active', 'trialing']
// paid-plan(ADR-0056): D1 Free allows 50 queries per cron run, shared with deleteExpiredCounters,
// purgeSignInAttempts and the reconcile of the copies (28), and 100 bound parameters per query: pages of 50 and a budget of 18
// queries; every run starts over, so some 200 old half-created companies (4 pages with one shard) would
// hide the rows after them.
// Upgrade: on Workers Paid, raise QUERY_BUDGET or loop until the pages run out.
const PAGE = 50
const QUERY_BUDGET = 18

// A request older than 7 days no longer serves a retry. One of a half-created company stays:
// it is what lets its creator complete it (#161). The daily cron runs this.
export async function purgeCreationRequests(env: Env, now: Date) {
  const before = new Date(now.getTime() - KEEP_MS).toISOString()
  const requests = companyCreationRequestRepo(env)
  let after = ''
  let used = 0

  while (used < QUERY_BUDGET) {
    const old = await requests.listOlderThan({ before, after, limit: PAGE })
    // Each shard costs its query plus, the first time in an isolate, the lookup of its binding.
    const shards = new Set(old.map(({ shardId }) => shardId)).size
    used += 1
    if (used + 2 * shards + 1 > QUERY_BUDGET) return
    const done = await completeOrGone(env, old)
    used += 2 * shards
    if (done.length) await requests.deleteOlderThan({ tenantIds: done, before })
    used += 1
    const last = old.at(-1)
    if (!last || old.length < PAGE) return
    after = last.tenantId
  }
}

async function completeOrGone(env: Env, requests: Request[]) {
  const gone = requests.filter(({ status }) => !LIVE.includes(status)).map((r) => r.tenantId)
  const liveByShard = Map.groupBy(
    requests.filter(({ status }) => LIVE.includes(status)),
    ({ shardId }) => shardId,
  )
  const complete: string[] = []
  for (const [shardId, live] of liveByShard) {
    const withRoot = await (await unitRepo(env, shardId)).withRoot(live.map((r) => r.tenantId))
    complete.push(...live.filter(({ tenantId }) => withRoot.has(tenantId)).map((r) => r.tenantId))
  }

  return [...gone, ...complete]
}
