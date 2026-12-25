import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { VIEW_TABLES } from '#domain/companies/views/saved-view/saved-view'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { listViews } from './list-views.logic'

export const listViewsRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get(
  '/views',
  zValidator('query', z.object({ table: z.enum(VIEW_TABLES) }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await listViews(c.env, {
        company: c.var.company,
        table: c.req.valid('query').table,
        cap: c.var.env.SAVED_VIEWS_PER_TABLE,
      }),
    ),
)
