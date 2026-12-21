import { describe, expect, it } from 'vitest'
import { loadMembership } from './permissions.test-support'

// Ticket #74: rejoinCheck(existing), whether a person may be invited into a company again, from the status of
// the membership they have there, if any. Removed people have none left (decision 4), so they may.

describe('rejoinCheck', () => {
  it.fails('@id:companies-74-19 a person with no membership, never a member or already removed, may be invited', async () => {
    const { rejoinCheck } = await loadMembership()

    expect(rejoinCheck(undefined)).toEqual({ ok: true })
  })

  it.fails('@id:companies-74-19 a person who is leaving may not be invited again yet', async () => {
    const { rejoinCheck } = await loadMembership()

    expect(rejoinCheck('leaving')).toEqual({ ok: false, code: 'companies.member_leaving' })
  })

  for (const status of ['active', 'suspended'] as const)
    it.fails(`@id:companies-74-19 a ${status} member is already a member`, async () => {
      const { rejoinCheck } = await loadMembership()

      expect(rejoinCheck(status)).toEqual({ ok: false, code: 'companies.already_member' })
    })
})
