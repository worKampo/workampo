import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useKeptInvitations } from './kept-invitations.hook'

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
  renderHook(({ query, items }) => useKeptInvitations(query, items), {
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
