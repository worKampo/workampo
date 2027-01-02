import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { holdsAnywhere } from '#domain/companies/permissions/can/can'
import {
  COMPANY_REQUESTS,
  type CompanyRequestKey,
} from '#domain/companies/platform-settings/limit-request/limit-request'
import { coreModule } from '#module'
import { changeLimit, countChange } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { requestBodySchema, requestHeaderSchema, sendRequest } from '../_shared/send-request.logic'

// Whoever may add may ask for more.
const ACTION_OF = {
  'core.max-people': coreModule.actions['core.members.invite'],
  'core.max-places': coreModule.actions['core.units.manage'],
} as const satisfies Record<CompanyRequestKey, unknown>

export const askForCompanyRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post(
  '/requests',
  zValidator('header', requestHeaderSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  zValidator('json', requestBodySchema(COMPANY_REQUESTS), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const { company, permissions, session, env } = c.var
    const input = c.req.valid('json')
    if (!holdsAnywhere(permissions, ACTION_OF[input.key]))
      throw new CompaniesError('companies.forbidden')
    const { tenantId } = company
    const request = await sendRequest(c.env, {
      id: c.req.valid('header')['idempotency-key'],
      owner: { tenantId, userId: null },
      userId: session.userId,
      input,
      onWrite: () => countChange(c.env, { tenantId, area: 'requests', limit: changeLimit(env) }),
    })

    return c.json({ request }, 201)
  },
)
