import { env } from 'cloudflare:workers'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { expect, it } from 'vitest'
import { users } from '#server/db/schema/global.d1'

it('every test starts from DB_GLOBAL with the migrations applied', async () => {
  const db = globalDb(env)
  await db.insert(users).values({
    id: crypto.randomUUID(),
    email: 'ana@example.com',
    createdAt: '2026-11-22T00:00:00.000Z',
    updatedAt: '2026-11-22T00:00:00.000Z',
  })

  expect(await db.select({ email: users.email }).from(users)).toEqual([
    { email: 'ana@example.com' },
  ])
})
