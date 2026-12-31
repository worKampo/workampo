// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from './structure.page.test-support'

// Ticket #73: Empresa › Estructura, the tree of units, from the person's side.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const open = (api = structureApi()) => renderApp({ path: '/c/northwind/structure', answer: api })
const title = () => screen.findByRole('heading', { level: 1, name: 'Estructura' })

describe('the Estructura page', () => {
  it('@id:companies-73-1 lists the tree with its units and a button to create one', async () => {
    open()

    await title()
    expect(await screen.findByRole('link', { name: 'Sede Norte' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Almacén Norte' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Sede Sur' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Nueva unidad' })).toBeTruthy()
  })

  it("@id:companies-73-3 offers «Añadir unidad dentro», «Mover…» and «Desactivar…» in a unit's menu", async () => {
    open()
    await title()

    await userEvent.click(await screen.findByRole('button', { name: 'Acciones de Almacén Norte' }))

    const menu = await screen.findByRole('menu')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Añadir unidad dentro', 'Mover…', 'Desactivar…'])
  })

  it('@id:companies-73-1 gives the company no menu and no link', async () => {
    open()
    await title()

    await screen.findByRole('link', { name: 'Sede Norte' })
    expect(screen.queryByRole('button', { name: 'Acciones de Northwind Logistics' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Northwind Logistics' })).toBeNull()
  })

  it('@id:companies-73-17 says a role that cannot change anything only reads it, with no menu', async () => {
    const read = NORTHWIND_TREE.map((unit) => ({ ...unit, manage: false, manageInside: false }))
    open(structureApi({ items: read, scope: { manageAnywhere: false, branch: null } }))
    await title()

    expect(
      await screen.findByText(
        'Solo puedes consultar la estructura. Para cambiarla, pídeselo a un propietario o administrador.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Acciones de/ })).toBeNull()
  })

  it('@id:companies-589-1 without units shows the company as the root and the slot of the first unit', async () => {
    open(structureApi({ items: NORTHWIND_TREE.slice(0, 1) }))
    await title()

    const tree = await screen.findByRole('list', { name: 'Unidades de Northwind Logistics' })
    const [root] = within(tree).getAllByRole('listitem')
    expect(root?.textContent).toContain('Northwind Logistics')
    expect(root?.className).toContain('bg-chrome')
    expect(within(tree).getByRole('heading', { name: 'Aún no hay unidades' })).toBeTruthy()
    expect(tree.textContent).toContain('dentro de Northwind Logistics para dar a cada persona')
    expect(within(tree).queryByRole('link')).toBeNull()
    expect(screen.queryByRole('searchbox')).toBeNull()

    await userEvent.click(within(tree).getByRole('button', { name: 'Añadir unidad' }))
    const drawer = await screen.findByRole('dialog', { name: 'Nueva unidad' })
    expect(within(drawer).getByLabelText('Dentro de').textContent).toContain(
      'Northwind Logistics (toda la empresa)',
    )
  })

  it('@id:companies-589-1 a person who cannot create sees the slot without «Añadir unidad»', async () => {
    open(
      structureApi({
        items: NORTHWIND_TREE.slice(0, 1),
        scope: { manageAnywhere: false, branch: null },
      }),
    )
    await title()

    const tree = await screen.findByRole('list', { name: 'Unidades de Northwind Logistics' })
    expect(within(tree).getByRole('heading', { name: 'Aún no hay unidades' })).toBeTruthy()
    expect(within(tree).queryByRole('button')).toBeNull()
  })

  const itemOf = async (name: string) =>
    (await screen.findByRole('link', { name })).closest('li[data-depth]') as HTMLElement

  it('@id:companies-613-1 draws a tree with no table nor headers, the company first and each unit indented', async () => {
    open()
    await title()
    const norte = await itemOf('Sede Norte')

    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryAllByRole('columnheader')).toHaveLength(0)
    const rows = within(norte.parentElement as HTMLElement).getAllByRole('listitem')
    expect(rows[0]?.textContent).toContain('Northwind Logistics')
    expect(rows[0]?.textContent).toContain('Empresa')
    expect(rows[0]?.textContent).toContain('Toda la empresa')
    expect(norte.getAttribute('data-depth')).toBe('0')
    const almacen = await itemOf('Almacén Norte')
    expect(almacen.getAttribute('data-depth')).toBe('1')
    expect(almacen.textContent).toContain('2 personas con acceso aquí')
    expect(almacen.textContent).toContain('Sin administrador')
    expect(norte.textContent).toContain('1 unidad dentro')
  })

  it('@id:companies-613-2 folds Sede Norte from its chevron, «Plegar» then «Desplegar»', async () => {
    open()
    await title()

    await userEvent.click(await screen.findByRole('button', { name: 'Plegar Sede Norte' }))

    expect(screen.queryByRole('link', { name: 'Almacén Norte' })).toBeNull()
    const toggle = screen.getByRole('button', { name: 'Desplegar Sede Norte' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: /(Plegar|Desplegar) Northwind/ })).toBeNull()
  })

  it('@id:companies-613-3 a search marks what it finds and dims the way to it, which is not counted', async () => {
    open()
    await title()
    await itemOf('Almacén Norte')

    await userEvent.type(screen.getByRole('searchbox'), 'Almacén')

    expect(await screen.findByText('Almacén', { selector: 'mark' })).toBeTruthy()
    expect((await itemOf('Almacén Norte')).getAttribute('data-anc')).not.toBe('true')
    expect((await itemOf('Sede Norte')).getAttribute('data-anc')).toBe('true')
    expect(screen.queryByRole('link', { name: 'Sede Sur' })).toBeNull()
    expect(within(screen.getByRole('main')).getByText('1 unidad')).toBeTruthy()
    // @id:companies-613-4: a tree has neither columns nor order to choose, so there is no menu for them.
    expect(screen.queryByRole('button', { name: 'Opciones de la tabla' })).toBeNull()
  })

  it('opens the create drawer from «Nueva» with the company as the place', async () => {
    open()
    await title()

    await userEvent.click(await screen.findByRole('button', { name: 'Nueva unidad' }))

    const drawer = await screen.findByRole('dialog', { name: 'Nueva unidad' })
    expect(within(drawer).getByRole('textbox', { name: 'Nombre' })).toBeTruthy()
    expect(within(drawer).getByRole('combobox', { name: 'Tipo' })).toBeTruthy()
  })

  it('puts «Nueva» in the head row with the title, and the read-only notice after the list', async () => {
    open()
    const heading = await title()

    const head = heading.closest('[data-slot="page-head"]')
    expect(head?.contains(await screen.findByRole('button', { name: 'Nueva unidad' }))).toBe(true)

    const read = NORTHWIND_TREE.map((unit) => ({ ...unit, manage: false, manageInside: false }))
    cleanup()
    open(structureApi({ items: read, scope: { manageAnywhere: false, branch: null } }))
    await title()
    const list = await screen.findByRole('link', { name: 'Sede Norte' })
    const notice = screen.getByText(/^Solo puedes consultar la estructura/)
    expect(notice.tagName).toBe('P')
    expect(list.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
