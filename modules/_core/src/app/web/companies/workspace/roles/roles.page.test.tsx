import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { rolesQueryKey } from '#app/use-cases/companies/_api/query-keys'
import type { RoleAction } from '#app/use-cases/companies/roles/list-roles/list-roles.hook'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { stubPhone } from '../history/history.page.test-support'
import { NORTHWIND, shellApi } from '../workspace.route.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const row = (action: string, admin: RoleAction['reach']['admin']): RoleAction => ({
  action,
  reach: { owner: 'full', admin, member: 'none', viewer: 'none' },
})

const ITEMS = [
  row('core.members.view', 'unit_and_inside'),
  row('core.members.invite', 'unit_and_inside'),
  row('core.units.manage', 'inside_only'),
  row('core.company.edit', 'company'),
  row('core.company.transfer', 'none'),
  row('core.company.delete', 'none'),
]

function openRoles({
  search = '',
  role = 'owner',
  seesPeople = true,
  answer = () => Response.json({ items: ITEMS }),
}: Partial<{
  search: string
  role: string
  seesPeople: boolean
  answer: () => Response
}> = {}) {
  const shell = shellApi({ context: () => Response.json({ ...NORTHWIND, role, seesPeople }) })

  return renderApp({
    path: `/c/northwind/roles${search}`,
    answer: (request) =>
      new URL(request.url).pathname === '/api/t/northwind/roles' ? answer() : shell(request),
  })
}

const cellsOf = (name: RegExp) =>
  within(screen.getByRole('row', { name }))
    .getAllByRole('cell')
    .map((cell) => within(cell).queryByRole('img')?.getAttribute('aria-label') ?? cell.textContent)

describe('Empresa › Roles', () => {
  it('@id:companies-408-1 is a table with the four roles, by areas, and says in words what is only in part', async () => {
    openRoles()

    const table = await screen.findByRole('table', { name: 'Qué puede hacer' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((head) => head.textContent),
    ).toEqual(['Qué puede hacer', 'Propietario', 'Administrador', 'Miembro', 'Lector'])
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((head) => head.textContent)
        .filter((text) => ['La app', 'Equipo', 'Estructura', 'Empresa'].includes(text ?? '')),
    ).toEqual(['La app', 'Equipo', 'Estructura', 'Empresa'])
    expect(cellsOf(/Crear, mover y desactivar unidades/)).toEqual([
      'Sí',
      'Dentro de su unidad, no en ella',
      'No',
      'No',
    ])
    expect(cellsOf(/Usar la app/)).toEqual(['Sí', 'Sí', 'Sí', 'Solo ver'])
    expect(cellsOf(/Salir de la empresa/)[0]).toBe('Pasando antes la propiedad')
    expect(screen.getAllByRole('row', { name: /borrar la empresa/ })).toHaveLength(1)
    expect(document.title).toContain('Roles')
  })

  it('@id:companies-408-2 a viewer sees it, without the sentence that leads to Equipo', async () => {
    openRoles({ role: 'viewer', seesPeople: false })

    expect(await screen.findByRole('table')).toBeTruthy()
    expect(screen.getByText(/Los roles son los mismos/)).toBeTruthy()
    expect(screen.queryByText(/se dan desde/)).toBeNull()
  })

  it('leads to Equipo whoever can open it', async () => {
    openRoles()

    const sentence = await screen.findByText(/se dan desde/)

    expect(within(sentence).getByRole('link', { name: 'Equipo' }).getAttribute('href')).toBe(
      '/c/northwind/team',
    )
  })

  it('@id:companies-408-3 on a phone the chosen role goes in the address, and the first one adds nothing', async () => {
    stubPhone()
    const { router } = openRoles()

    const admin = await screen.findByRole('radio', { name: 'Administrador' })
    expect(admin.getAttribute('aria-checked')).toBe('true')
    await userEvent.click(screen.getByRole('radio', { name: 'Miembro' }))
    expect(router.state.location.search).toEqual({ tab: 'member' })
    expect(screen.getByText(/No cambia accesos ni configuración/)).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Administrador' }))
    expect(router.state.location.search).toEqual({})
  })

  it('@id:companies-408-3 on a phone it opens on the role of the address', async () => {
    stubPhone()
    openRoles({ search: '?tab=member' })

    const member = await screen.findByRole('radio', { name: 'Miembro' })

    expect(member.getAttribute('aria-checked')).toBe('true')
  })

  it('@id:companies-752-1 @id:companies-752-2 on a phone the note of an action goes only with a role that can do it', async () => {
    stubPhone()
    openRoles()
    const invite = async () =>
      (await screen.findByText('Invitar y dar o quitar accesos')).closest('li') as HTMLElement
    const note = 'Solo puede dar roles que no permitan más que el suyo.'

    expect(within(await invite()).getByText(note)).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Miembro' }))

    expect(within(await invite()).getByRole('img', { name: 'No' })).toBeTruthy()
    expect(within(await invite()).queryByText(note)).toBeNull()
  })

  it('says so when the roles do not load, and tries again', async () => {
    let fails = true
    openRoles({
      answer: () =>
        fails ? problem({ status: 400, code: 'api.unknown' }) : Response.json({ items: ITEMS }),
    })

    expect(await screen.findByText('No se han podido cargar los roles.')).toBeTruthy()
    fails = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('table')).toBeTruthy()
  })

  it('keeps the table when a later load fails, says so, and tries again', async () => {
    let fails = false
    const { queryClient } = openRoles({
      answer: () =>
        fails ? problem({ status: 400, code: 'api.unknown' }) : Response.json({ items: ITEMS }),
    })
    await screen.findByRole('table')

    fails = true
    void queryClient.invalidateQueries({ queryKey: rolesQueryKey('northwind') })
    expect(await screen.findByText('No se han podido cargar los roles.')).toBeTruthy()
    expect(screen.getByRole('table')).toBeTruthy()

    fails = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.queryByText('No se han podido cargar los roles.')).toBeNull())
    expect(screen.getByRole('table')).toBeTruthy()
  })
})
