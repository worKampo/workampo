import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { UnitCreateDrawer } from './unit-create-drawer'

// The drawer's shell needs the router; the form is what is under test.
vi.mock('../../../../../_shared/drawer/route-drawer/route-drawer', () => ({
  useRouteDrawer: () => ({ close: () => {} }),
  RouteDrawer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

vi.mock('../../../../../_shared/toast/toast', () => ({ useToast: () => () => {} }))
const mutate = vi.hoisted(() => vi.fn())
vi.mock('#app/use-cases/companies/units/create-unit/create-unit.hook', () => ({
  useCreateUnit: () => ({ isPending: false, mutate }),
}))

// The limit has its own tests, in structure.create.test.tsx and structure.ask.test.tsx.
vi.mock('#app/use-cases/companies/limit-requests/ask-for-company/ask-for-company.hook', () => ({
  useAskForCompany: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))
vi.mock('#app/use-cases/companies/units/read-unit-limit/read-unit-limit.hook', () => ({
  useUnitLimit: () => ({
    data: { used: 1, max: 200 },
    isFetchedAfterMount: true,
    failureCount: 0,
    fetchStatus: 'idle',
  }),
}))

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  mutate.mockReset()
})

const unit = (manageInside: boolean) =>
  ({
    id: 'root',
    parentId: null,
    name: 'Northwind',
    kind: '',
    code: null,
    isActive: true,
    isRoot: true,
    version: 1,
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

// Northwind, with Almacén Norte (an area) in it.
const twoPlaces = {
  items: [
    unit(true),
    {
      ...unit(true),
      id: 'almacen',
      parentId: 'root',
      name: 'Almacén Norte',
      kind: 'area',
      isRoot: false,
    },
  ],
  kinds: ['area'],
} as unknown as UnitList

describe('the type of a new unit', () => {
  const kind = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Tipo' })
  async function createSite() {
    render(<UnitCreateDrawer slug="northwind" units={twoPlaces} initialParent="almacen" />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Sede Este')
    await userEvent.type(kind(), 'sede')
    fireEvent.submit(kind().closest('form') as HTMLFormElement)
  }
  const MISPLACED = '"Sede" no puede ir dentro de Almacén Norte.'

  it('@id:companies-617-4 says it cannot go there, does not send it, and stops saying it in a place it can', async () => {
    await createSite()

    expect(await screen.findByText(MISPLACED)).toBeTruthy()
    expect(mutate).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: /^Dentro de/ }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /^Northwind/ }))

    expect(screen.queryByText(MISPLACED)).toBeNull()
    fireEvent.submit(kind().closest('form') as HTMLFormElement)
    await vi.waitFor(() => expect(mutate).toHaveBeenCalledOnce())
    expect(mutate.mock.calls[0]?.[0].input).toEqual({
      parentId: 'root',
      name: 'Sede Este',
      kind: 'sede',
    })
  })

  const buildingRefused = 'Ese tipo de unidad no puede ir ahí dentro.'
  const submitForm = () => fireEvent.submit(kind().closest('form') as HTMLFormElement)
  async function sendBuilding() {
    const view = render(
      <UnitCreateDrawer slug="northwind" units={twoPlaces} initialParent="almacen" />,
    )
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nombre' }), 'Nave 1')
    await userEvent.type(kind(), 'edificio')
    submitForm()
    await vi.waitFor(() => expect(mutate).toHaveBeenCalledOnce())

    return view
  }
  const refuse = () =>
    act(() =>
      mutate.mock.calls[0]?.[1].onError(
        new ApiError({ status: 409, code: 'companies.unit_kind_misplaced' }),
      ),
    )

  it('@id:companies-617-4 keeps in the field what only the API knows cannot go there', async () => {
    await sendBuilding()

    refuse()

    expect(await screen.findByText(buildingRefused)).toBeTruthy()
  })

  it('@id:companies-617-4 says nothing of a place already changed when the API refuses the one before', async () => {
    await sendBuilding()
    await userEvent.click(screen.getByRole('button', { name: /^Dentro de/ }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /^Northwind/ }))

    refuse()

    expect(screen.queryByText(buildingRefused)).toBeNull()
  })

  it('@id:companies-617-4 sends again, with its key, a creation whose answer was lost, also when it would no longer fit', async () => {
    const { rerender } = await sendBuilding()
    const [root, almacen] = twoPlaces.items
    const nowTeam = { ...twoPlaces, items: [root, { ...almacen, kind: 'team' }] } as UnitList
    rerender(<UnitCreateDrawer slug="northwind" units={nowTeam} initialParent="almacen" />)

    submitForm()

    await vi.waitFor(() => expect(mutate).toHaveBeenCalledTimes(2))
    expect(mutate.mock.calls[1]?.[0]).toEqual(mutate.mock.calls[0]?.[0])
  })
})
