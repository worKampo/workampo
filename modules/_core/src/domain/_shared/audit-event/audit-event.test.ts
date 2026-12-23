import { describe, expect, it } from 'vitest'
import { auditChanges, auditConsequences, defineAuditEvents } from './audit-event'

// Ticket #75: defineAuditEvents(moduleId, { [key]: { target, textKey } }) declares the events a module can write in
// the history (ADR-0097 point 6.6). The `@ts-expect-error` lines prove the type refuses what is not the module's.

const unit = { target: 'unit', textKey: 'history:events.unit_renamed' } as const

describe('defineAuditEvents', () => {
  it('each event keeps its key, its target and its text, reachable by its key', () => {
    const events = defineAuditEvents('core', { 'core.units.renamed': unit })

    expect(events['core.units.renamed']).toEqual({ key: 'core.units.renamed', ...unit })
  })

  it('a key that is not the module’s is refused by the type and by the check', () => {
    // @ts-expect-error another module's prefix
    expect(() => defineAuditEvents('core', { 'ganado.animals.sold': unit })).toThrow('ganado')
    // @ts-expect-error no prefix
    expect(() => defineAuditEvents('core', { 'units.renamed.x': unit })).toThrow('units.renamed.x')
    // @ts-expect-error two parts are not <module>.<resource>.<event>
    expect(() => defineAuditEvents('core', { 'core.renamed': unit })).toThrow('core.renamed')
    // Four parts satisfy the template type, so only the check stops them.
    expect(() => defineAuditEvents('core', { 'core.units.name.changed': unit })).toThrow('core')
  })
})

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
