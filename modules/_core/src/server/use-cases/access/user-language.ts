import type { Language } from '@workampo/i18n'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { userRepo } from './_repo/user.d1.repo'

// The language an account has chosen, for another domain that orders or writes by it.
export async function userLanguage(
  env: GlobalDbEnv,
  userId: string,
): Promise<Language | undefined> {
  return (await userRepo(env).findById(userId))?.language ?? undefined
}
