import { describe, expect, it } from 'vitest'
import { rejoinCheck } from './membership'

// Ticket #74: rejoinCheck(existing), whether a person may be invited into a company again, from the status of
// the membership they have there, if any. Removed people have none left (decision 4), so they may.

describe('rejoinCheck', () => {
  it('@id:companies-74-19 a person with no membership, never a member or already removed, may be invited', () => {
    expect(rejoinCheck(undefined)).toEqual({ ok: true })
  })

  it('@id:companies-74-19 a person who is leaving may not be invited again yet', () => {
    expect(rejoinCheck('leaving')).toEqual({ ok: false, code: 'companies.member_leaving' })
  })

  for (const status of ['active', 'suspended'] as const)
    it(`@id:companies-74-19 a ${status} member is already a member`, () => {
      expect(rejoinCheck(status)).toEqual({ ok: false, code: 'companies.already_member' })
    })
})
