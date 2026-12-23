import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { listHistory, requireHistory } from './list-history.logic'
import { historyQuerySchema } from './list-history.query'

export const listHistoryRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get(
  '/history',
  // Before the query: whoever may not see the history gets the 403 whatever they ask.
  async (c, next) => {
    requireHistory(c.var.access)
    await next()
  },
  zValidator('query', historyQuerySchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(await listHistory(c.env, { company: c.var.company, query: c.req.valid('query') })),
)
