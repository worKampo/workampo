import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { UnitCreateDrawer } from './unit-create-drawer'

// The drawer's shell needs the router; the form is what is under test.
vi.mock('../../../../../_shared/drawer/route-drawer/route-drawer', () => ({
  useRouteDrawer: () => ({ close: () => {} }),
  RouteDrawer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

vi.mock('../../../../../_shared/toast/toast', () => ({ useToast: () => () => {} }))
vi.mock('#app/use-cases/companies/units/create-unit/create-unit.hook', () => ({
  useCreateUnit: () => ({ isPending: false, mutate: () => {} }),
}))

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const unit = (manageInside: boolean) =>
  ({
    id: 'root',
    parentId: null,
    name: 'Northwind',
    kind: '',
    code: null,
    isActive: true,
    isRoot: true,
    people: 1,
    admins: [],
    hasAdmin: false,
    manage: true,
    manageInside,
  }) as UnitList['items'][number]

const list = (manageInside: boolean) =>
  ({ items: [unit(manageInside)], kinds: [] }) as unknown as UnitList

const view = (manageInside: boolean) => (
  <UnitCreateDrawer slug="northwind" units={list(manageInside)} initialParent="root" />
)

describe('UnitCreateDrawer', () => {
  it('keeps the form and what was typed, read-only, when the last place to create in goes away', async () => {
    const { rerender } = render(view(true))
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Nombre' })
    fireEvent.change(name, { target: { value: 'Sede Este' } })

    rerender(view(false))

    const kept = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })
    expect(kept.value).toBe('Sede Este')
    expect(kept.readOnly).toBe(true)
  })
})
