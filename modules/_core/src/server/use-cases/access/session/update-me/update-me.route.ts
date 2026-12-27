import { zValidator } from '@hono/zod-validator'
import { LANGUAGES } from '@workampo/i18n'
import { Hono } from 'hono'
import { z } from 'zod'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'
import type { AppEnv } from '../../../env'
import { AccessError } from '../../errors'
import { requireSession, type SessionVariables } from '../../require-session.middleware'
import { updateMe } from './update-me.logic'

const body = z
  .strictObject({ name: nameSchema.optional(), language: z.enum(LANGUAGES).optional() })
  .refine(({ name, language }) => name !== undefined || language !== undefined)

export const updateMeRoute = new Hono<AppEnv & { Variables: SessionVariables }>().patch(
  '/me',
  requireSession,
  zValidator('json', body, (result) => {
    if (!result.success) throw new AccessError('access.invalid_request')
  }),
  async (c) =>
    c.json(await updateMe(c.env, { userId: c.var.session.userId, ...c.req.valid('json') })),
)
