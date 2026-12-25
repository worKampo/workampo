import type { Language } from '@workampo/i18n'
import type { Context } from 'hono'
import type { AppEnv } from '../../../env'
import { userRepo } from '../../_repo/user.d1.repo'
import { readSession } from '../../require-session.middleware'

// The language of the account behind the request, for a public page that everyone may see: with no
// session, an ended one or a database that fails, the page is still shown, in another language.
export async function accountLanguage(c: Context<AppEnv>): Promise<Language | undefined> {
  try {
    const session = await readSession(c)
    const user = session && (await userRepo(c.env).findById(session.userId))

    return user?.language ?? undefined
  } catch (error) {
    // Without the message, which may hold personal data.
    console.error(
      JSON.stringify({
        event: 'account_language.read_failed',
        error: error instanceof Error ? error.name : 'unknown',
      }),
    )

    return undefined
  }
}
