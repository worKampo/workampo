import { companyCreationRequestRepo } from '../../_repo/company-creation-request.d1.repo'
import { unitRepo } from '../../_repo/unit.d1.repo'

type Env = { DB_GLOBAL: D1Database }
type Request = { tenantId: string; shardId: string; status: string }

const KEEP_MS = 7 * 24 * 60 * 60 * 1000 // the person, 2026-12-03 (#162)
const LIVE = ['active', 'trialing']
// D1's free plan allows 50 queries per invocation and 100 bound parameters per query.
// shortcut: at most 500 old requests looked at per day; page across runs if creations outgrow it.
const PAGE = 50
const MAX_PAGES = 10

// A request older than 7 days no longer serves a retry. One of a half-created company stays:
// it is what lets its creator complete it (#161). The daily cron runs this.
export async function purgeCreationRequests(env: Env, now: Date) {
  const before = new Date(now.getTime() - KEEP_MS).toISOString()
  const requests = companyCreationRequestRepo(env)
  let after = ''

  for (let page = 0; page < MAX_PAGES; page++) {
    const old = await requests.listOlderThan({ before, after, limit: PAGE })
    const done = await completeOrGone(env, old)
    if (done.length) await requests.deleteOlderThan({ tenantIds: done, before })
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
