import { zValidator } from '@hono/zod-validator'
import { requestIdOf } from '@workampo/server/http/request-id'
import { Hono } from 'hono'
import { z } from 'zod'
import { emailSchema } from '#domain/access/sign-in/email/email'
import { changeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { createInvitations } from './create-invitations.logic'
import { MAX_ITEMS } from './create-invitations.max-items'

const createInvitationsSchema = z.object({
  items: z
    .array(z.object({ email: emailSchema, roleKey: z.string().min(1), unitId: z.string().min(1) }))
    .min(1)
    .max(MAX_ITEMS)
    .superRefine((items, context) => {
      for (const [index, { email }] of items.entries())
        if (items.findIndex((item) => item.email === email) < index)
          context.addIssue({ code: 'custom', path: [index, 'email'] })
    }),
})

export const createInvitationsRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().post(
  '/invitations',
  zValidator('header', z.object({ 'idempotency-key': z.uuid() }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  zValidator('json', createInvitationsSchema, (result) => {
    if (result.success) return
    const code = 'companies.invalid_request'
    throw new CompaniesError(code, {
      errors: result.error.issues.map(({ path }) => ({ pointer: `/${path.join('/')}`, code })),
    })
  }),
  async (c) => {
    const items = await createInvitations(c.env, {
      reader: {
        company: c.var.company,
        permissions: c.var.permissions,
        publicBaseUrl: c.var.env.PUBLIC_BASE_URL,
      },
      by: { userId: c.var.session.userId, requestId: requestIdOf(c) },
      limit: changeLimit(c.var.env),
      idempotencyKey: c.req.valid('header')['idempotency-key'],
      items: c.req.valid('json').items,
    })

    return c.json({ items }, 201)
  },
)
