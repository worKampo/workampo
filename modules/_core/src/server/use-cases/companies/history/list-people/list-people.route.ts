import { Hono } from 'hono'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import type { CompanyVariables } from '../../require-member.middleware'
import { requireHistory } from '../_shared/require-history.middleware'
import { listPeople } from './list-people.logic'

export const listPeopleRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get('/history-participants', requireHistory, async (c) =>
  c.json({ items: await listPeople(c.env, c.var.company) }),
)
