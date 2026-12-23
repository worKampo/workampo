import { describe, expect, it } from 'vitest'
import { auditChanges, auditConsequences } from './audit-entry'

describe('what an entry holds', () => {
  it('a change needs its type, and holds nothing else', () => {
    const change = { field: 'name', type: 'text', before: 'Almacén Norte', after: null }

    expect(auditChanges.parse([change])).toEqual([change])
    expect(auditChanges.safeParse([{ ...change, type: 'email' }]).success).toBe(false)
    expect(auditChanges.safeParse([{ ...change, email: 'a@b.test' }]).success).toBe(false)
  })

  it('a consequence is a user id with the role gained or lost, and nothing else', () => {
    const consequence = { userId: 'user-1', effect: 'loses', roleKey: 'member' }

    expect(auditConsequences.parse([consequence])).toEqual([consequence])
    expect(auditConsequences.safeParse([{ ...consequence, name: 'Ana' }]).success).toBe(false)
  })
})
