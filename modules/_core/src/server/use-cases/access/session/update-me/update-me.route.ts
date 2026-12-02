import { zValidator } from '@hono/zod-validator'
import { LANGUAGES } from '@workampo/i18n'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../../../_shared/http/app-env'
import { AccessError } from '../../errors'
import { requireSession, type SessionVariables } from '../../require-session.middleware'
import { updateMe } from './update-me.logic'

export const updateMeRoute = new Hono<AppEnv & { Variables: SessionVariables }>().patch(
  '/me',
  requireSession,
  zValidator('json', z.strictObject({ language: z.enum(LANGUAGES) }), (result) => {
    if (!result.success) throw new AccessError('access.invalid_request')
  }),
  async (c) =>
    c.json(
      await updateMe(c.env, {
        userId: c.var.session.userId,
        language: c.req.valid('json').language,
      }),
    ),
)
