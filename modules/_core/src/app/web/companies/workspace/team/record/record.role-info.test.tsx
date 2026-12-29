// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { access, openAccesses } from './record.test-support'

// Ticket #732: what a role can do, from the record of a person.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

type Record = Awaited<ReturnType<typeof openAccesses>>['record']

const ADMIN = 'Qué puede hacer un Administrador'
const iconOf = (record: Record, name = ADMIN) => record.getByRole('button', { name })
const dialogOf = (name = ADMIN) => screen.findByRole('dialog', { name })

describe('the ⓘ of an access', () => {
  it('@id:companies-732-1 tells what its role can do and leads to that role in Roles', async () => {
    const { record } = await openAccesses({ roles: [access('admin', 'norte')] })

    await userEvent.click(iconOf(record))

    const dialog = within(await dialogOf())
    expect(document.activeElement).toBe(dialog.getByRole('heading', { name: ADMIN }))
    const structure = within(await dialog.findByRole('region', { name: 'Estructura' }))
    const units = structure.getByText('Crear, mover y desactivar unidades')
    expect(units.textContent).toContain('Dentro de su unidad, no en ella')
    expect(dialog.getByText(/^Gestiona a las personas/)).toBeTruthy()
    const all = dialog.getByRole('link', { name: /^Ver todos los roles/ })
    expect(all.getAttribute('href')).toBe('/c/northwind/roles')
    expect(all.getAttribute('target')).toBe('_blank')
  })

  it('leads to the role it is about when it is not the first of the page', async () => {
    const { record } = await openAccesses({ roles: [access('viewer', 'norte')] })

    await userEvent.click(iconOf(record, 'Qué puede hacer un Lector'))

    const dialog = within(await dialogOf('Qué puede hacer un Lector'))
    expect(dialog.getByRole('link', { name: /^Ver todos/ }).getAttribute('href')).toBe(
      '/c/northwind/roles?tab=viewer',
    )
  })

  it('@id:companies-752-3 says nothing under an action its role cannot do', async () => {
    const reach = { owner: 'full', admin: 'unit_and_inside', member: 'none', viewer: 'none' }
    const { record } = await openAccesses({
      roles: [access('viewer', 'norte')],
      roleActions: () => Response.json({ items: [{ action: 'core.members.invite', reach }] }),
    })

    await userEvent.click(iconOf(record, 'Qué puede hacer un Lector'))

    const dialog = within(await dialogOf('Qué puede hacer un Lector'))
    const invite = (await dialog.findByText('Invitar y dar o quitar accesos')).closest('li')
    expect(within(invite as HTMLElement).getByRole('img', { name: 'No' })).toBeTruthy()
    expect(dialog.queryByText(/Solo puede dar roles/)).toBeNull()
  })

  it.each([
    { how: 'Esc', close: (dialog: HTMLElement) => fireEvent(dialog, new Event('cancel')) },
    {
      how: 'a click outside',
      close: (dialog: HTMLElement) => {
        fireEvent.mouseDown(dialog)
        fireEvent.click(dialog)
      },
    },
    {
      how: 'its ×',
      close: (dialog: HTMLElement) =>
        fireEvent.click(within(dialog).getAllByRole('button', { name: 'Cerrar' })[0] as Element),
    },
  ])('$how closes it alone, and the focus goes back to the icon', async ({ close }) => {
    const { record } = await openAccesses({ roles: [access('admin', 'norte')] })
    await userEvent.click(iconOf(record))

    close(await dialogOf())

    await waitFor(() => expect(screen.queryByRole('dialog', { name: ADMIN })).toBeNull())
    expect(screen.getByRole('dialog', { name: 'Ana' })).toBeTruthy()
    expect(document.activeElement).toBe(iconOf(record))
  })

  it('selecting its text from the title to the body does not close it', async () => {
    const { record } = await openAccesses({ roles: [access('admin', 'norte')] })
    await userEvent.click(iconOf(record))
    const dialog = await dialogOf()

    // Pressed in one block and released in another, the browser gives the click to what holds both: the dialog.
    fireEvent.mouseDown(within(dialog).getByRole('heading', { name: ADMIN }))
    fireEvent.click(dialog)

    expect(screen.queryByRole('dialog', { name: ADMIN })).toBeTruthy()
  })

  it('is there too for who only reads the access', async () => {
    const { record } = await openAccesses({ roles: [access('owner', 'root')] })

    expect(iconOf(record, 'Qué puede hacer un Propietario')).toBeTruthy()
  })

  it('a role this web does not know has none', async () => {
    const { record } = await openAccesses({ roles: [access('auditor', 'norte')] })

    expect(record.queryByRole('button', { name: /^Qué puede hacer/ })).toBeNull()
  })

  it('says so when the list does not load, and tries again', async () => {
    let fails = true
    const { record } = await openAccesses({
      roles: [access('admin', 'norte')],
      roleActions: () =>
        fails ? problem({ status: 400, code: 'api.unknown' }) : Response.json({ items: [] }),
    })
    await userEvent.click(iconOf(record))
    const dialog = within(await dialogOf())
    expect(await dialog.findByText('No se han podido cargar los roles.')).toBeTruthy()

    fails = false
    await userEvent.click(dialog.getByRole('button', { name: 'Reintentar' }))

    expect(await dialog.findByRole('region', { name: 'La app' })).toBeTruthy()
  })
})
