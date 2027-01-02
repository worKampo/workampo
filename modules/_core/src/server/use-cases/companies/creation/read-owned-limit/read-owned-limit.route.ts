import { Hono } from 'hono'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { ownedUsage } from '../../_shared/company-usage'

// The companies I own, of those I may own, so the form warns before it is filled in; the creation decides on its own.
export const readOwnedLimitRoute = new Hono<AppEnv>().get(
  '/companies/limit',
  requireSession,
  async (c) => {
    const { userId } = c.var.session

    return c.json((await ownedUsage(c.env, [userId]))(userId))
  },
)
