import { Hono } from 'hono'
import { coreLimits } from '#module'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { ownedUsage } from '../../_shared/company-usage'
import { withOwnRequest } from '../../_shared/limit-request'

// The companies I own, of those I may own, so the form warns before it is filled in, with
// what I asked for; the creation decides on its own.
export const readOwnedLimitRoute = new Hono<AppEnv>().get(
  '/companies/limit',
  requireSession,
  async (c) => {
    const { userId } = c.var.session

    return c.json(
      await withOwnRequest(c.env, {
        usage: (await ownedUsage(c.env, [userId]))(userId),
        key: coreLimits['core.max-owned'].key,
        userId,
      }),
    )
  },
)
