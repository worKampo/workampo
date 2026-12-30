import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { previewMove } from './move-unit.preview.logic'

const previewQuerySchema = z.object({ parentId: z.string().min(1) })

export const moveUnitPreviewRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get(
  '/units/:id/move-preview',
  zValidator('query', previewQuerySchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) =>
    c.json(
      await previewMove(c.env, {
        company: c.var.company,
        permissions: c.var.permissions,
        id: c.req.param('id'),
        parentId: c.req.valid('query').parentId,
      }),
    ),
)
