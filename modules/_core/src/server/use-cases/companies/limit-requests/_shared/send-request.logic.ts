import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { UniqueViolationError } from '@workampo/server/db/unique-violation-error'
import { z } from 'zod'
import {
  isAskable,
  parsePurpose,
} from '#domain/companies/platform-settings/limit-request/limit-request'
import { coreLimits } from '#module'
import { readLimit } from '../../../_shared/read-limit/read-limit'
import {
  type LimitRequestRow,
  limitRequestRepo,
  type RequestOwner,
} from '../../_repo/platform-settings/limit-request.d1.repo'
import { limitRequestView } from '../../_shared/limit-request'
import { CompaniesError } from '../../errors'

export const requestHeaderSchema = z.object({ 'idempotency-key': z.uuid() })

// `key`: one of the limits whoever asks may ask about.
export const requestBodySchema = <const K extends readonly [string, ...string[]]>(keys: K) =>
  z.object({ key: z.enum(keys), asked: z.int(), purpose: z.string().default('') })

type Ask = {
  // Its Idempotency-Key, so the same request sent again is the one already there.
  id: string
  owner: RequestOwner
  userId: string
  input: { key: keyof typeof coreLimits; asked: number; purpose: string }
  // What happens right before it is written, and never for one sent again.
  onWrite?: () => Promise<void>
}

// Asks for a higher limit: one waiting at a time for each limit, whoever sent it.
export async function sendRequest(env: GlobalDbEnv, ask: Ask) {
  const { id, owner, userId, input, onWrite } = ask
  const purpose = parsePurpose(input.purpose)
  if (!purpose.ok) throw new CompaniesError('companies.invalid_request')
  const repo = limitRequestRepo(env)
  const sent = await repo.byId(id)
  const setting = coreLimits[input.key]
  const max = await readLimit(env, {
    setting,
    tenantId: owner.tenantId,
    ...(owner.userId !== null && { userId: owner.userId }),
  })
  const answerWith = (request: LimitRequestRow) => limitRequestView(request, { max, userId })
  if (sent) return answerWith(sameRequest(sent, ask))

  if (max === null || !isAskable(setting, { asked: input.asked, max }))
    throw new CompaniesError('companies.invalid_request')
  await onWrite?.()
  try {
    await repo.add({
      id,
      key: input.key,
      owner,
      requestedBy: userId,
      asked: input.asked,
      had: max,
      purpose: purpose.value,
      at: new Date().toISOString(),
    })
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    const twin = await repo.byId(id)
    if (!twin) throw new CompaniesError('companies.already_requested')
    sameRequest(twin, ask)
  }
  const added = await repo.byId(id)

  return added ? answerWith(added) : null
}

// The one this key created, which is only an answer for whoever sent it and while it asks for the same.
function sameRequest(stored: LimitRequestRow, { owner, userId, input }: Ask) {
  const isSame =
    stored.requestedBy === userId &&
    stored.tenantId === owner.tenantId &&
    stored.userId === owner.userId &&
    stored.key === input.key &&
    stored.asked === input.asked
  if (!isSame) throw new CompaniesError('companies.idempotency_mismatch')

  return stored
}
