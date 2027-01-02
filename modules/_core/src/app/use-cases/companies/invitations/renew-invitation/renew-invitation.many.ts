import { ApiError } from '../../../_shared/api-error/api-error'

// So many at once, so a long selection neither takes forever nor floods the API.
const AT_ONCE = 4

export type RenewalRefusal = 'recent' | 'full' | 'gone' | 'failed'

function refusalOf(error: unknown): RenewalRefusal {
  if (!(error instanceof ApiError)) return 'failed'
  if (error.code === 'companies.invitation_renewed_recently') return 'recent'
  if (error.code === 'companies.people_limit') return 'full'

  return error.status === 404 ? 'gone' : 'failed'
}

export type Renewals<Renewed> = {
  renewed: Renewed[]
  refused: { id: string; why: RenewalRefusal }[]
  // The connection was lost: what had not been asked for by then was not.
  offline: boolean
}

// Each one on its own: one that is refused does not stop the others. Only without connection the rest are left.
export async function renewMany<Renewed>(
  ids: readonly string[],
  renew: (id: string) => Promise<Renewed>,
): Promise<Renewals<Renewed>> {
  const result: Renewals<Renewed> = { renewed: [], refused: [], offline: false }
  const waiting = [...ids]
  async function work() {
    for (let id = waiting.shift(); id !== undefined; id = waiting.shift()) {
      if (result.offline) {
        result.refused.push({ id, why: 'failed' })
        continue
      }
      try {
        result.renewed.push(await renew(id))
      } catch (error) {
        if (error instanceof ApiError && error.status === 0) result.offline = true
        result.refused.push({ id, why: refusalOf(error) })
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))

  return result
}
