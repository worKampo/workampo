import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useKeptRows } from './kept-rows.hook'

const invitation = (id: string, over: Partial<Invitation> = {}) =>
  ({
    id,
    altKey: `code-${id}`,
    email: `${id}@example.com`,
    link: null,
    expiresAt: '2030-01-08T10:00:00.000Z',
    invitedBy: null,
    accesses: [{ roleKey: 'member', unit: { id: 'norte', name: 'Sede Norte', isRoot: false } }],
    ...over,
  }) as Invitation

const LUCIA = { id: 'lucia' } as MemberRow

const kept = (items: MemberRow[] = [LUCIA]) =>
  renderHook(({ query, items }) => useKeptRows(query, { items, units: [] }), {
    initialProps: { query: 'a', items },
  })
const idsOf = ({ items }: { items: MemberRow[] }) => items.map(({ id }) => id)

describe('the invitations a list keeps', () => {
  it('has the new ones first though the page does not bring them, and once when it does', () => {
    const { result, rerender } = kept()
    act(() => result.current.add([invitation('eva'), invitation('tom')]))

    expect(idsOf(result.current)).toEqual(['eva', 'tom', 'lucia'])
    expect(result.current.kept.fresh).toEqual(['eva', 'tom'])
    expect(result.current.items[0]).toMatchObject({
      type: 'invitation',
      status: 'invited',
      access: { roleKey: 'member' },
      accesses: 1,
      invitation: { altKey: 'code-eva' },
    })

    rerender({ query: 'a', items: [LUCIA, { id: 'eva' } as MemberRow] })
    expect(idsOf(result.current)).toEqual(['tom', 'lucia', 'eva'])
  })

  it('leaves them once the list asks for something else, and does not bring them back', () => {
    const { result, rerender } = kept()
    act(() => result.current.add([invitation('eva')]))

    rerender({ query: 'b', items: [LUCIA] })
    expect(idsOf(result.current)).toEqual(['lucia'])
    rerender({ query: 'a', items: [LUCIA] })
    expect(idsOf(result.current)).toEqual(['lucia'])
  })

  it('has the new days of a renewed one, and no longer the one that is cancelled', () => {
    const { result } = kept()
    act(() => result.current.add([invitation('eva')]))
    const expiresAt = '2030-01-15T10:00:00.000Z'
    act(() => result.current.change([invitation('eva', { expiresAt })]))

    expect(result.current.items[0]?.invitation?.expiresAt).toBe(expiresAt)
    expect(result.current.kept.changed).toEqual(['eva'])

    act(() => result.current.drop('eva'))
    expect(idsOf(result.current)).toEqual(['lucia'])
    expect(result.current.removing).toEqual(['eva'])
  })
})

describe('an invitation just created whose accesses change', () => {
  it('has what it gives now though the page does not bring it, and goes when it is let go', () => {
    const { result } = kept()
    act(() => result.current.add([invitation('eva')]))
    act(() => {
      const row = result.current.hold('eva')
      if (row) result.current.settle({ ...row, accesses: 2 })
    })

    expect(result.current.items[0]).toMatchObject({ id: 'eva', accesses: 2 })

    act(() => result.current.release('eva'))
    expect(idsOf(result.current)).toEqual(['lucia'])
  })
})

describe('an invitation with several accesses that is renewed', () => {
  it('has its strongest access in the row, whatever the order they come in', () => {
    const { result } = kept()
    act(() => result.current.add([invitation('eva')]))
    const accesses = ['viewer', 'admin', 'member'].map((roleKey) => ({
      roleKey,
      unit: { id: `u-${roleKey}`, name: roleKey, isRoot: false },
    })) as Invitation['accesses']
    act(() => result.current.change([invitation('eva', { accesses })]))

    expect(result.current.items[0]).toMatchObject({ access: { roleKey: 'admin' }, accesses: 3 })
  })
})

describe('a row that changes', () => {
  const PAU = { id: 'pau' } as MemberRow
  const ANA = { id: 'ana', accesses: 1 } as MemberRow

  it('stays where it was, moved elsewhere or no longer sent, with the newest the page knows', () => {
    const { result, rerender } = kept([LUCIA, ANA, PAU])
    act(() => void result.current.hold('ana'))
    act(() => result.current.settle({ ...ANA, accesses: 2 }))

    rerender({ query: 'a', items: [LUCIA, PAU] })
    expect(idsOf(result.current)).toEqual(['lucia', 'ana', 'pau'])
    expect(result.current.items[1]?.accesses).toBe(2)

    rerender({ query: 'a', items: [LUCIA, PAU, { ...ANA, accesses: 3 }] })
    expect(idsOf(result.current)).toEqual(['lucia', 'ana', 'pau'])
    expect(result.current.items[1]?.accesses).toBe(3)
  })

  it('goes once the list asks for something else, or when it is let go', () => {
    const { result, rerender } = kept([ANA, PAU])
    act(() => void result.current.hold('ana'))
    rerender({ query: 'a', items: [PAU] })
    act(() => result.current.release('ana'))
    expect(idsOf(result.current)).toEqual(['pau'])

    act(() => void result.current.hold('pau'))
    rerender({ query: 'b', items: [] })
    expect(idsOf(result.current)).toEqual([])
  })

  it('one the page does not have is not held', () => {
    const { result } = kept([PAU])
    let row: MemberRow | undefined = PAU
    act(() => {
      row = result.current.hold('ana')
    })

    expect(row).toBeUndefined()
    expect(idsOf(result.current)).toEqual(['pau'])
  })
})
