import { Hono } from 'hono'
import { type AccessEnv, callerOf } from '../../members/access-change/access-change.caller'
import { confirmStructure } from './confirm-structure.logic'

export const confirmStructureRoute = new Hono<AccessEnv>().post(
  '/first-steps/confirm-structure',
  async (c) => {
    await confirmStructure(c.env, callerOf(c))

    return c.body(null, 204)
  },
)
