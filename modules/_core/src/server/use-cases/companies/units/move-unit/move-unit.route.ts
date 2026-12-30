import { zValidator } from '@hono/zod-validator'
import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { z } from 'zod'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { moveUnit } from './move-unit.logic'

const moveUnitSchema = z.object({ parentId: z.string().min(1), previewMark: z.string().min(1) })

export const moveUnitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post(
  '/units/:id/move',
  zValidator('json', moveUnitSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await moveUnit(c.env, {
        company: c.var.company,
        permissions: c.var.permissions,
        by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
        limit: changeLimit(c.var.env),
        id: c.req.param('id'),
        ...c.req.valid('json'),
      }),
    ),
)
