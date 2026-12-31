import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'
import { pathId } from './_shared/path-id'

type Who = { slug: string; userId: string }

export async function readPerson(client: ApiClient, { slug, userId }: Who) {
  const response = await send(() =>
    client.api.t[':slug'].people[':id'].$get({ param: { slug, id: pathId(userId) } }),
  )

  return await response.json()
}

export async function removePerson(client: ApiClient, { slug, userId }: Who) {
  await send(() =>
    client.api.t[':slug'].people[':id'].remove.$post({ param: { slug, id: pathId(userId) } }),
  )
}

// Whoever asks leaves the company.
export async function leaveCompany(client: ApiClient, slug: string) {
  await send(() => client.api.t[':slug'].leave.$post({ param: { slug } }))
}

// A key per attempt, so a retry of the same attempt cannot give it twice.
export async function giveAccess(
  client: ApiClient,
  args: Who & { unitId: string; roleKey: string; idempotencyKey: string },
) {
  const response = await send(() =>
    client.api.t[':slug'].people[':personId'].accesses.$post({
      param: { slug: args.slug, personId: pathId(args.userId) },
      header: { 'idempotency-key': args.idempotencyKey },
      json: { unitId: args.unitId, roleKey: args.roleKey },
    }),
  )

  return await response.json()
}

// A person has one access in each unit, so the unit names it.
export async function changeAccess(
  client: ApiClient,
  { slug, userId, unitId, roleKey }: Who & { unitId: string; roleKey: string },
) {
  const response = await send(() =>
    client.api.t[':slug'].people[':personId'].accesses[':id'].$patch({
      param: { slug, personId: pathId(userId), id: pathId(unitId) },
      json: { roleKey },
    }),
  )

  return await response.json()
}

export async function removeAccess(
  client: ApiClient,
  { slug, userId, unitId }: Who & { unitId: string },
) {
  const response = await send(() =>
    client.api.t[':slug'].people[':personId'].accesses[':id'].remove.$post({
      param: { slug, personId: pathId(userId), id: pathId(unitId) },
    }),
  )

  return await response.json()
}
