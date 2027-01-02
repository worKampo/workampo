import { LANGUAGES, type Language } from '@workampo/i18n'
import { z } from 'zod'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'
import { type CopiesEnv, sendPersonCopiesOrReport } from '../../../companies/person-copies'
import { userRepo } from '../../_repo/user.d1.repo'
import { AccessError } from '../../errors'

// What a person may change of their account, the same from the app and from the backoffice.
export const updateMeBody = z
  .strictObject({ name: nameSchema.optional(), language: z.enum(LANGUAGES).optional() })
  .refine(({ name, language }) => name !== undefined || language !== undefined)

// Changes what is given and leaves the rest. A new name reaches the member of each of my companies.
export async function updateMe(
  env: CopiesEnv,
  {
    userId,
    name,
    language,
  }: { userId: string; name?: string | undefined; language?: Language | undefined },
) {
  const user = await userRepo(env).update({
    id: userId,
    fields: { ...(name !== undefined && { name }), ...(language !== undefined && { language }) },
    updatedAt: new Date().toISOString(),
  })
  if (!user) throw new AccessError('access.unauthenticated')
  if (name !== undefined) await sendPersonCopiesOrReport(env, userId)

  return user
}
