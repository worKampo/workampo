import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { PERSON_REQUESTS } from '#domain/companies/platform-settings/limit-request/limit-request'
import { requireSession } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import { requestBodySchema, requestHeaderSchema, sendRequest } from '../_shared/send-request.logic'

// What a person asks for themselves. One waiting at a time is already the limit of how many they send.
export const askForPersonRoute = new Hono<AppEnv>().post(
  '/requests',
  requireSession,
  zValidator('header', requestHeaderSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  zValidator('json', requestBodySchema(PERSON_REQUESTS), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const { userId } = c.var.session
    const request = await sendRequest(c.env, {
      id: c.req.valid('header')['idempotency-key'],
      owner: { tenantId: null, userId },
      userId,
      input: c.req.valid('json'),
    })

    return c.json({ request }, 201)
  },
)
