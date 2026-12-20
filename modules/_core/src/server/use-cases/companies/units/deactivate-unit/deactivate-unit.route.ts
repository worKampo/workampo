import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { deactivateUnit, reactivateUnit } from './deactivate-unit.logic'
import { previewDeactivation } from './deactivate-unit.preview.logic'

export const deactivateUnitRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>()
  .get('/units/:id/deactivate-preview', async (c) =>
    c.json(await previewDeactivation(c.env, { company: c.var.company, id: c.req.param('id') })),
  )
  .post('/units/:id/deactivate', async (c) =>
    c.json(
      await deactivateUnit(c.env, {
        company: c.var.company,
        userId: c.var.session.userId,
        id: c.req.param('id'),
      }),
    ),
  )
  .post('/units/:id/reactivate', async (c) =>
    c.json(
      await reactivateUnit(c.env, {
        company: c.var.company,
        userId: c.var.session.userId,
        id: c.req.param('id'),
      }),
    ),
  )
