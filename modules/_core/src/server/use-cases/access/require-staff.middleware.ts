import { problemJson } from '@workampo/server/http/problem-json'
import { createMiddleware } from 'hono/factory'
import type { StaffRole } from '#domain/access/staff'
import type { ErrorCode } from '#domain/errors'
import type { BoEnv } from '../env'
import { staffSessionCookie } from './session/session.cookie'
import { readStaffSession } from './staff/staff-session/staff-session.logic'

export type StaffVariables = { staff: { userId: string; role: StaffRole } }

// Everything of the backoffice behind the sign-in asks here who it is and with which role.
export const requireStaff = createMiddleware<BoEnv & { Variables: StaffVariables }>(
  async (c, next) => {
    const staff = await readStaffSession(c.env, staffSessionCookie.read(c))
    if (!staff)
      return problemJson({ code: 'access.unauthenticated' satisfies ErrorCode, status: 401 })

    c.set('staff', staff)
    await next()
  },
)
