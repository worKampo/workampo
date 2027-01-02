import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { Usage } from '#domain/_shared/platform-setting/platform-setting'
import { standingOf } from '#domain/companies/platform-settings/limit-request/limit-request'
import {
  type LimitRequestRow,
  limitRequestRepo,
  type RequestOwner,
} from '../_repo/platform-settings/limit-request.d1.repo'

// What whoever reaches a limit reads of its last request: who is waiting for more, or why it was left as it is.
export type LimitRequest =
  | { status: 'waiting'; at: string; by: { name: string | null; isMe: boolean } }
  | { status: 'declined'; answer: string }

export function limitRequestView(
  request: LimitRequestRow,
  { max, userId }: { max: number | null; userId: string },
): LimitRequest | null {
  const standing = standingOf(request, max)
  if (standing === 'waiting')
    return {
      status: 'waiting',
      at: request.createdAt,
      by: { name: request.requesterName, isMe: request.requestedBy === userId },
    }

  return standing === null ? null : { status: 'declined', answer: request.answer ?? '' }
}

// A limit with its request, for whoever asks.
export async function withRequest<U extends Usage>(
  env: GlobalDbEnv,
  { usage, key, owner, userId }: { usage: U; key: string; owner: RequestOwner; userId: string },
) {
  const latest = await limitRequestRepo(env).latest({ key, owner })

  return {
    ...usage,
    request: latest ? limitRequestView(latest, { max: usage.max, userId }) : null,
  }
}
