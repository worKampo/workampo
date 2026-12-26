import { ProblemError } from '@workampo/server/http/problem-json'
import type { ErrorCode } from '#domain/errors'
import type { CoreEnv } from '../../../env'
import { hitRateLimit } from '../rate-limit'
import type { CompanyChangeArea } from '../window/window'

export type ChangeLimit = { perCompany: number; windowSeconds: number }

export const changeLimit = (
  env: Pick<CoreEnv, 'RATE_LIMIT_CHANGES_PER_COMPANY' | 'RATE_LIMIT_WINDOW_SECONDS'>,
): ChangeLimit => ({
  perCompany: env.RATE_LIMIT_CHANGES_PER_COMPANY,
  windowSeconds: env.RATE_LIMIT_WINDOW_SECONDS,
})

// One change of the company's data in an area, by anyone, or the 429 of one too many. Every area has the same limit
// and its own counter, so one never holds another back. A use case calls it right before its write: a refusal or a
// replay does not count, so nobody without the permission spends the company's changes. Only an invitation refused for
// who it names counts, in an area of its own.
export async function countChange(
  env: { DB_GLOBAL: D1Database },
  { tenantId, area, limit }: { tenantId: string; area: CompanyChangeArea; limit: ChangeLimit },
) {
  const isOver = await hitRateLimit(env, {
    purpose: `${area}_change`,
    subjectKind: 'company',
    subject: tenantId,
    threshold: limit.perCompany,
    windowSeconds: limit.windowSeconds,
    now: new Date(),
  })
  if (isOver) throw new ProblemError<ErrorCode>({ code: 'api.too_many_changes', status: 429 })
}
