import { describe, expect, it } from 'vitest'
import { defineAuditEvents, type UndoableKey } from './audit-event'

// Ticket #75: defineAuditEvents(moduleId, { [key]: { target, textKey, undo } }) declares the events a module can write in
// the history (ADR-0097 point 6.6). The `@ts-expect-error` lines prove the type refuses what is not the module's.

const text = { target: 'unit', textKey: 'history:events.unit_renamed' } as const
const unit = { ...text, undo: { from: 'nowhere', because: 'a reason' } } as const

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

  // Ticket #662.
  it('an event that does not say how it is undone, or why it is not, does not compile', () => {
    // @ts-expect-error no `undo`
    defineAuditEvents('core', { 'core.units.renamed': text })
    // @ts-expect-error not undone, and no reason
    defineAuditEvents('core', { 'core.units.renamed': { ...text, undo: { from: 'nowhere' } } })
    // @ts-expect-error undone, and no text for the entry it leaves
    defineAuditEvents('core', { 'core.units.renamed': { ...text, undo: { from: 'toast' } } })
  })

  it('tells by its type which events can be undone', () => {
    const undone = { ...text, undo: { from: 'toast', textKey: 'history:undone.x' } } as const
    const events = defineAuditEvents('core', { 'core.units.a': undone, 'core.units.b': unit })
    const undoable: Record<UndoableKey<typeof events>, true> = { 'core.units.a': true }
    // @ts-expect-error one that is not undone
    const refused: UndoableKey<typeof events> = 'core.units.b'

    expect(Object.keys(undoable)).not.toContain(refused)
  })
})
