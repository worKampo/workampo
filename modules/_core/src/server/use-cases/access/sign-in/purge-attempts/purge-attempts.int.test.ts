import { env } from 'cloudflare:workers'
import { expect, it } from 'vitest'
import { signInAttemptRepo } from '../../_repo/sign-in-attempt.d1.repo'
import { addUser } from '../../backoffice/_shared/all-users/all-users.test-support'
import { purgeSignInAttempts } from './purge-attempts.logic'

const NOW = new Date('2026-12-31T03:00:00.000Z')

it('@id:access-849-4 an attempt goes after 30 days, and not before', async () => {
  const { id: userId } = await addUser({})
  const at = ['2026-12-01T02:59:59.999Z', '2026-12-01T03:00:00.000Z', '2026-12-30T10:00:00.000Z']
  for (const createdAt of at)
    await signInAttemptRepo(env).create({
      id: crypto.randomUUID(),
      userId,
      method: 'code',
      status: 'pending',
      browser: null,
      os: null,
      city: null,
      createdAt,
    })

  await purgeSignInAttempts(env, NOW)

  const { results } = await env.DB_GLOBAL.prepare(
    'SELECT created_at FROM core_user_sign_in_attempt WHERE user_id = ? ORDER BY created_at',
  )
    .bind(userId)
    .all()
  expect(results.map((row) => row.created_at)).toEqual(at.slice(1))
})
