import { zValidator } from '@hono/zod-validator'
import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { z } from 'zod'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { deactivateUnit, reactivateUnit } from './deactivate-unit.logic'
import { previewDeactivation } from './deactivate-unit.preview.logic'

const deactivateSchema = z.object({ previewMark: z.string().min(1) })

export const deactivateUnitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>()
  .get('/units/:id/deactivate-preview', async (c) =>
    c.json(
      await previewDeactivation(c.env, {
        company: c.var.company,
        permissions: c.var.permissions,
        id: c.req.param('id'),
      }),
    ),
  )
  .post(
    '/units/:id/deactivate',
    zValidator('json', deactivateSchema, (result) => {
      if (!result.success) throw new CompaniesError('companies.invalid_request')
    }),
    async (c) =>
      c.json(
        await deactivateUnit(c.env, {
          company: c.var.company,
          permissions: c.var.permissions,
          by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
          limit: changeLimit(c.var.env),
          id: c.req.param('id'),
          previewMark: c.req.valid('json').previewMark,
        }),
      ),
  )
  .post('/units/:id/reactivate', async (c) =>
    c.json(
      await reactivateUnit(c.env, {
        company: c.var.company,
        permissions: c.var.permissions,
        by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
        limit: changeLimit(c.var.env),
        id: c.req.param('id'),
      }),
    ),
  )
