import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../_shared/api-error/api-error'
import { renewMany } from './renew-invitation.many'

const recent = new ApiError({ code: 'companies.invitation_renewed_recently', status: 409 })
const gone = new ApiError({ code: 'companies.not_found', status: 404 })
const offline = new ApiError({ code: 'api.unexpected', status: 0 })

const answering = (errors: Record<string, unknown>) => async (id: string) => {
  if (errors[id]) throw errors[id]
  return id
}

describe('renewing several invitations', () => {
  it('goes on with the others when one is refused, and says why each was', async () => {
    const result = await renewMany(['a', 'b', 'c', 'd'], answering({ b: recent, c: gone }))

    expect(result.renewed).toEqual(['a', 'd'])
    expect(result.refused).toEqual([
      { id: 'b', why: 'recent' },
      { id: 'c', why: 'gone' },
    ])
    expect(result.offline).toBe(false)
  })

  it('asks for no more once the connection is lost', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f']
    const asked: string[] = []
    const result = await renewMany(ids, async (id) => {
      asked.push(id)
      throw offline
    })

    expect(asked).toEqual(['a', 'b', 'c', 'd'])
    expect(result).toMatchObject({ renewed: [], offline: true })
    expect(result.refused).toHaveLength(ids.length)
  })

  it('never has more than four on their way', async () => {
    let now = 0
    let most = 0
    await renewMany(['1', '2', '3', '4', '5', '6', '7', '8', '9'], async () => {
      now += 1
      most = Math.max(most, now)
      await Promise.resolve()
      now -= 1
    })

    expect(most).toBe(4)
  })
})
