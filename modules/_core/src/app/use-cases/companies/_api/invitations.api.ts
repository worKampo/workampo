import type { InferRequestType } from 'hono/client'
import type { ApiClient } from '../../_shared/api-client'
import { ApiError, send } from '../../_shared/api-error/api-error'
import { pathId } from './_shared/path-id'

type Invitations = ApiClient['api']['t'][':slug']['invitations']
type Where = { slug: string }

export type InvitationItem = InferRequestType<Invitations['$post']>['json']['items'][number]

// All of them or none. The form sends a key per attempt, so a retry of the same attempt cannot invite twice.
export async function createInvitations(
  client: ApiClient,
  args: Where & { items: InvitationItem[]; idempotencyKey: string },
) {
  const response = await send(() =>
    client.api.t[':slug'].invitations.$post({
      param: { slug: args.slug },
      header: { 'idempotency-key': args.idempotencyKey },
      json: { items: args.items },
    }),
  )

  return await response.json()
}

// By its id or its code.
export async function readInvitation(client: ApiClient, { slug, ref }: Where & { ref: string }) {
  const response = await send(() =>
    client.api.t[':slug'].invitations[':id'].$get({ param: { slug, id: pathId(ref) } }),
  )

  return await response.json()
}

export async function readInvitationLimit(client: ApiClient, { slug }: Where) {
  const response = await send(() =>
    client.api.t[':slug'].invitations.limit.$get({ param: { slug } }),
  )

  return await response.json()
}

export async function renewInvitation(client: ApiClient, { slug, id }: Where & { id: string }) {
  const response = await send(() =>
    client.api.t[':slug'].invitations[':id'].renew.$post({ param: { slug, id: pathId(id) } }),
  )

  return await response.json()
}

export async function cancelInvitation(client: ApiClient, { slug, id }: Where & { id: string }) {
  await send(() =>
    client.api.t[':slug'].invitations[':id'].cancel.$post({ param: { slug, id: pathId(id) } }),
  )
}

// A text too long to be a link is refused before it is read: for the person it is one more link that does not work.
export async function openLink(client: ApiClient, token: string) {
  try {
    const response = await send(() => client.api.invitations.open.$post({ json: { token } }))

    return await response.json()
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { state: 'broken' as const }

    throw error
  }
}

export async function acceptInvitation(client: ApiClient, token: string) {
  const response = await send(() => client.api.invitations.accept.$post({ json: { token } }))

  return await response.json()
}
