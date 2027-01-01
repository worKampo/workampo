import { zValidator } from '@hono/zod-validator'
import { LANGUAGES } from '@workampo/i18n'
import { Hono } from 'hono'
import { z } from 'zod'
import type { BoEnv } from '../../../env'
import { AccessError } from '../../errors'
import { requireStaff, type StaffVariables } from '../../require-staff.middleware'
import { readMe } from '../../session/me/me.logic'
import { staffSessionCookie } from '../../session/session.cookie'
import { updateMe } from '../../session/update-me/update-me.logic'
import { signOutStaff } from './staff-session.logic'

const body = z.strictObject({ language: z.enum(LANGUAGES) })

// The person's account is the same as in the app, so what they change here is changed there too.
export const staffSessionRoute = new Hono<BoEnv & { Variables: StaffVariables }>()
  .get('/me', requireStaff, async (c) => {
    const { userId, role } = c.var.staff

    return c.json({ ...(await readMe(c.env, userId)), role })
  })
  .patch(
    '/me',
    requireStaff,
    zValidator('json', body, (result) => {
      if (!result.success) throw new AccessError('access.invalid_request')
    }),
    async (c) => {
      const { userId, role } = c.var.staff

      return c.json({ ...(await updateMe(c.env, { userId, ...c.req.valid('json') })), role })
    },
  )
  .delete('/sessions/current', requireStaff, async (c) => {
    // requireStaff has just read this cookie.
    await signOutStaff(c.env, staffSessionCookie.read(c) ?? '')
    staffSessionCookie.clear(c)

    return c.body(null, 204)
  })
