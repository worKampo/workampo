import { Hono } from 'hono'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { checkSlug } from './check-slug.logic'

export const checkSlugRoute = new Hono<AppEnv>().get(
  '/companies/availability',
  requireSession,
  async (c) => c.json(await checkSlug(c.env, c.req.query('slug') ?? '')),
)
