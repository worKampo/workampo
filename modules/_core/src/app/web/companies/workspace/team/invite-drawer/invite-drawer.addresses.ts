import type { ApiError, ApiErrorCode } from '#app/use-cases/_shared/api-error/api-error'
import { emailSchema } from '#domain/access/sign-in/email/email'

export const isAddress = (text: string) => emailSchema.safeParse(text).success

// Who would be invited now: the addresses that are one, as they are sent and each once, with the one still being written if
// it is already good; and how many of the rest are left out. What is half written is not wrong yet.
export function addressesOf(tags: readonly string[], writing: string) {
  const good = new Set<string>()
  let skipped = 0
  for (const tag of tags) {
    const { data } = emailSchema.safeParse(tag)
    if (data === undefined) skipped += 1
    else good.add(data)
  }
  const { data: written } = emailSchema.safeParse(writing)
  if (written !== undefined) good.add(written)

  return { emails: [...good], skipped }
}

// Why the API refused each address: it points at them by their place in what was sent.
export function refusedIn(error: ApiError, sent: readonly string[]): Map<string, ApiErrorCode> {
  const refused = new Map<string, ApiErrorCode>()
  for (const { pointer, code } of error.errors) {
    const place = /^\/items\/(\d+)\/email$/.exec(pointer)?.[1]
    const email = place === undefined ? undefined : sent[Number(place)]
    if (email !== undefined) refused.set(email, code)
  }

  return refused
}
