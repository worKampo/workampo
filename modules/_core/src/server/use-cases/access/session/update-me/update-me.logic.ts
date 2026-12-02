import type { Language } from '@workampo/i18n'
import { userRepo } from '../../_repo/user.d1.repo'
import { AccessError } from '../../errors'

export async function updateMe(
  env: { DB_GLOBAL: D1Database },
  { userId, language }: { userId: string; language: Language },
) {
  const user = await userRepo(env).changeLanguage({
    id: userId,
    language,
    updatedAt: new Date().toISOString(),
  })
  if (!user) throw new AccessError('access.unauthenticated')

  return user
}
