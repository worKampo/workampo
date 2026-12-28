import { Hono } from 'hono'
import { type AccessEnv, callerOf } from '../access-change/access-change.caller'
import { memberToChange } from '../access-change/access-change.person.logic'
import { removePerson } from './remove-member.logic'

export const removeMemberRoute = new Hono<AccessEnv>().post('/people/:id/remove', async (c) => {
  const company = callerOf(c)
  const memberId = await memberToChange(c.env, {
    company,
    personId: c.req.param('id'),
    action: 'core.members.remove',
  })
  await removePerson(c.env, { company, memberId })

  return c.body(null, 204)
})
