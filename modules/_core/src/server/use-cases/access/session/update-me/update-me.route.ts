import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import { AccessError } from '../../errors'
import { requireSession, type SessionVariables } from '../../require-session.middleware'
import { updateMe, updateMeBody } from './update-me.logic'

export const updateMeRoute = new Hono<AppEnv & { Variables: SessionVariables }>().patch(
  '/me',
  requireSession,
  zValidator('json', updateMeBody, (result) => {
    if (!result.success) throw new AccessError('access.invalid_request')
  }),
  async (c) =>
    c.json(await updateMe(c.env, { userId: c.var.session.userId, ...c.req.valid('json') })),
)
