import { expect, test } from '@playwright/test'
import {
  addPeople,
  CODE,
  createUnit,
  deactivate,
  isStaging,
  ownNorthwind,
  units,
} from '../structure.test-support'
import {
  figures,
  levelOf,
  openRecord,
  openStructure,
  rowMenu,
  toast,
  unitRow,
  unitRows,
} from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #73: Empresa › Estructura, the tree of the company's units. «Northwind Logistics» has Sede Norte
// (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas. The scenarios that give roles to other
// people write them into the local database, so they do not run against a deployed environment.
const LOCAL_ONLY = 'the roles of other people are written into the local database'
const PEOPLE = ['Bea', 'Carlos', 'Diana', 'Elena', 'Fermín', 'Gloria', 'Hugo']

test('@id:companies-73-1 the tree starts with the company and shows each unit with its kind and people', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await addPeople(company, [
    { name: 'Bea', role: 'admin', unitId: tree.sedeNorte },
    { name: 'Eva', role: 'member', unitId: tree.sedeNorte },
    { name: 'Rosa', role: 'admin', unitId: company.id },
  ])
  await page.goto(`/c/${company.slug}`)

  // Empresa › Estructura, from the menu.
  const nav = page.getByRole('navigation')
  const link = nav.getByRole('link', { name: 'Estructura' })
  if (!(await link.isVisible())) await nav.getByRole('button', { name: 'Empresa' }).click()
  await link.click()
  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/structure$`))

  const first = unitRows(page).first()
  await expect(first).toContainText('Northwind Logistics')
  await expect(first).toContainText('Empresa')
  await expect(rowMenu(page, 'Northwind Logistics')).toHaveCount(0)

  const sedeNorte = unitRow(page, 'Sede Norte')
  await expect(sedeNorte).toContainText('SN')
  await expect(sedeNorte).toContainText('Sede')
  await expect(sedeNorte).toContainText('2 personas con acceso aquí')
  // Rows name no administrator, they only warn when there is none: Almacén Norte has Sede Norte's, and the
  // whole company's (Rosa) count for no unit.
  await expect(sedeNorte).not.toContainText('Bea')
  await expect(sedeNorte).not.toContainText('Sin administrador')
  await expect(unitRow(page, 'Almacén Norte')).not.toContainText('Sin administrador')
  await expect(unitRow(page, 'Sede Sur')).toContainText('Sin administrador')
  await expect(unitRow(page, 'Sede Sur')).not.toContainText('Rosa')
  for (const name of ['Almacén Norte', 'Oficina Norte', 'Sede Sur', 'Almacén Sur', 'Finanzas'])
    await expect(unitRow(page, name)).toBeVisible()

  const cifras = await figures(page)
  for (const name of [
    'Unidades activas',
    'Unidades sin administrador',
    'Unidades desactivadas',
    'Todas las unidades',
  ])
    await expect(cifras.getByRole('radio', { name: new RegExp(name) })).toBeVisible()
  await expect(cifras.getByRole('radio', { name: /Unidades activas/ })).toBeChecked()
  await expect(cifras.getByRole('radio', { name: /Unidades sin administrador/ })).toContainText('3')

  await cifras.getByRole('radio', { name: /Unidades sin administrador/ }).click()

  for (const name of ['Sede Sur', 'Almacén Sur', 'Finanzas'])
    await expect(unitRow(page, name)).toBeVisible()
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte'])
    await expect(unitRow(page, name)).toHaveCount(0)
})

test('@id:companies-589-1 a company without units shows its root and the slot of the first unit, which goes away when it is created', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page, { empty: true })

  await openStructure(page, company.slug)

  const tree = page.getByRole('list', { name: 'Unidades de Northwind Logistics' })
  await expect(tree).toBeVisible()
  await expect(tree).toContainText('Northwind Logistics')
  await expect(tree).toContainText('Empresa')
  await expect(tree).toContainText('Toda la empresa · 1 persona con acceso')
  await expect(tree.getByRole('heading', { name: 'Aún no hay unidades' })).toBeVisible()
  await expect(
    tree.getByText(
      'Crea sedes, áreas o equipos dentro de Northwind Logistics para dar a cada persona acceso solo a su parte. Mientras no haya ninguna, cada acceso vale para toda la empresa.',
    ),
  ).toBeVisible()
  await expect(tree.getByRole('button', { name: 'Añadir unidad' })).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Filtros' })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: /Árbol|Tabla/ })).toHaveCount(0)

  await tree.getByRole('button', { name: 'Añadir unidad' }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('Sede Norte')
  await drawer.getByRole('combobox', { name: 'Tipo' }).fill('Sede')
  await drawer.getByRole('button', { name: 'Crear unidad' }).click()

  await expect(toast(page, 'Unidad creada')).toBeVisible()
  const created = unitRow(page, 'Sede Norte')
  await expect(created).toBeVisible()
  // Under the company, at the first indent level.
  expect(await levelOf(created)).toBe(0)
  await expect(page.getByText('Aún no hay unidades')).toHaveCount(0)
})

test('@id:companies-589-2 the company is picked as «toda la empresa», and its row has no menu, no record and the page background', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  const picked = 'Northwind Logistics (toda la empresa)'

  await page.getByRole('button', { name: 'Nueva unidad' }).click()
  const drawer = page.getByRole('dialog', { name: /Nueva unidad/ })
  await drawer.getByLabel('Dentro de').click()
  await page.getByRole('menuitemradio', { name: /Northwind Logistics/ }).click()
  await expect(drawer.getByLabel('Dentro de')).toContainText(picked)
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)

  await rowMenu(page, 'Almacén Norte').click()
  await page.getByRole('menuitem', { name: 'Mover…' }).click()
  const dialog = page.getByRole('dialog', { name: /Mover Almacén Norte/ })
  await dialog.getByLabel('Nuevo lugar').click()
  await page.getByRole('menuitemradio', { name: /Northwind Logistics/ }).click()
  await expect(dialog.getByLabel('Nuevo lugar')).toContainText(picked)
  await dialog.getByRole('button', { name: 'Cancelar' }).click()

  const root = unitRows(page).first()
  await expect(root).toContainText('Northwind Logistics')
  await expect(rowMenu(page, 'Northwind Logistics')).toHaveCount(0)
  await expect(root.getByRole('link')).toHaveCount(0)
  const colors = await root.evaluate((row) => {
    const paint = (value: string) => {
      const probe = document.createElement('div')
      probe.style.backgroundColor = value
      document.body.appendChild(probe)
      const color = getComputedStyle(probe).backgroundColor
      probe.remove()

      return color
    }

    return {
      chrome: paint('var(--chrome)'),
      surface: paint('var(--surface)'),
      root: getComputedStyle(row).backgroundColor,
    }
  })
  expect(colors.root).toBe(colors.chrome)
  expect(colors.root).not.toBe(colors.surface)
})

test('@id:companies-73-3 «Añadir dentro» of Sede Norte creates Almacén Este inside it, with its code in its record', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)

  await rowMenu(page, 'Sede Norte').click()
  await page.getByRole('menuitem', { name: /Añadir (unidad )?dentro/ }).click()
  const drawer = page.getByRole('dialog')
  await expect(drawer.getByLabel('Dentro de')).toContainText('Sede Norte')
  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('Almacén Este')
  await drawer.getByRole('combobox', { name: 'Tipo' }).fill('Ár')
  await page.getByRole('option', { name: 'Área' }).click()
  await drawer.getByRole('button', { name: 'Crear unidad' }).click()

  await expect(toast(page, 'Unidad creada')).toBeVisible()
  const created = unitRow(page, 'Almacén Este')
  await expect(created).toBeVisible()
  expect(await levelOf(created)).toBe((await levelOf(unitRow(page, 'Sede Norte'))) + 1)
  const record = await openRecord(page, 'Almacén Este')
  await expect(record).toContainText(CODE)
  await expect(record.getByRole('button', { name: /Copiar/ })).toBeVisible()
  const all = await units(page.request, company.slug)
  const sedeNorte = all.find((u) => u.name === 'Sede Norte')
  expect(all.find((u) => u.name === 'Almacén Este')?.parentId).toBe(sedeNorte?.id)
})

test('@id:companies-73-4 a name already used inside Sede Norte, in another case, is refused; inside Sede Sur it is free', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  await rowMenu(page, 'Sede Norte').click()
  await page.getByRole('menuitem', { name: /Añadir (unidad )?dentro/ }).click()
  const drawer = page.getByRole('dialog')

  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('almacén norte')
  await drawer.getByRole('combobox', { name: 'Tipo' }).fill('Área')
  await drawer.getByRole('button', { name: 'Crear unidad' }).click()

  await expect(
    drawer.getByText('Ya hay una unidad con ese nombre en el mismo sitio.'),
  ).toBeVisible()
  await expect(toast(page, 'Unidad creada')).toHaveCount(0)
  expect((await units(page.request, company.slug)).map((u) => u.name)).not.toContain(
    'almacén norte',
  )

  await drawer.getByLabel('Dentro de').click()
  await page.getByRole('menuitemradio', { name: /Sede Sur/ }).click()
  await drawer.getByRole('button', { name: 'Crear unidad' }).click()

  await expect(toast(page, 'Unidad creada')).toBeVisible()
  const all = await units(page.request, company.slug)
  const sedeSur = all.find((u) => u.name === 'Sede Sur')
  expect(all.find((u) => u.name === 'almacén norte')?.parentId).toBe(sedeSur?.id)
})

test('@id:companies-73-5 closing a new unit with a name written asks before discarding it', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  await page.getByRole('button', { name: 'Nueva unidad' }).click()
  const drawer = page.getByRole('dialog', { name: /Nueva unidad/ })
  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('Almacén Este')

  await drawer.getByRole('button', { name: 'Cerrar' }).click()

  const question = page.getByRole('alertdialog', { name: '¿Descartar los cambios?' })
  await expect(question).toBeVisible()
  await question.getByRole('button', { name: 'Seguir editando' }).click()
  await expect(drawer.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Almacén Este')

  await drawer.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar' }).click()

  await expect(drawer).toHaveCount(0)
  expect((await units(page.request, company.slug)).map((u) => u.name)).not.toContain('Almacén Este')
})

test('@id:companies-73-6 Esc keeps the name of Almacén Norte; Enter saves the new one and the tree shows it', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  const record = await openRecord(page, 'Almacén Norte')
  const name = record.getByRole('textbox', { name: 'Nombre' })

  await name.fill('Almacén Central')
  await name.press('Escape')

  await expect(name).toHaveValue('Almacén Norte')
  await expect(toast(page, 'Nombre guardado')).toHaveCount(0)
  expect((await units(page.request, company.slug)).map((u) => u.name)).toContain('Almacén Norte')

  await name.fill('Almacén Central')
  await name.press('Enter')

  await expect(toast(page, 'Nombre guardado')).toBeVisible()
  await expect(unitRow(page, 'Almacén Central')).toBeVisible()
  await expect(unitRow(page, 'Almacén Norte')).toHaveCount(0)
})

test('@id:companies-73-7 an empty name or the name of Oficina Norte stays in the field with its error and saves nothing', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  const record = await openRecord(page, 'Almacén Norte')
  const name = record.getByRole('textbox', { name: 'Nombre' })

  await name.fill('')
  await name.press('Tab')
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(name).toHaveValue('')

  await name.fill('Oficina Norte')
  await name.press('Tab')
  await expect(
    record.getByText('Ya hay una unidad con ese nombre en el mismo sitio.'),
  ).toBeVisible()
  await expect(name).toHaveValue('Oficina Norte')

  await expect(toast(page, 'Nombre guardado')).toHaveCount(0)
  const names = (await units(page.request, company.slug)).map((u) => u.name)
  expect(names.filter((n) => n === 'Oficina Norte')).toHaveLength(1)
  expect(names).toContain('Almacén Norte')
})

test('@id:companies-73-8 a new kind for Finanzas is saved and comes among the suggestions of the other records', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  const record = await openRecord(page, 'Finanzas')
  const kind = record.getByRole('combobox', { name: 'Tipo' })

  await kind.fill('Departamento')
  await kind.press('Tab')

  await expect(toast(page, 'Tipo guardado')).toBeVisible()
  await record.getByRole('button', { name: 'Cerrar' }).click()
  const other = await openRecord(page, 'Sede Sur')
  await other.getByRole('combobox', { name: 'Tipo' }).fill('')
  await expect(page.getByRole('option', { name: 'Departamento' })).toBeVisible()
})

test('@id:companies-73-21 searching «alm» shows the two warehouses with the units that hold them; «Sin administrador» leaves out the whole company ones', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const archivo = await createUnit(page.request, {
    slug: company.slug,
    parentId: company.id,
    name: 'Archivo',
    kind: 'Sede',
  })
  await deactivate(company, archivo)
  await addPeople(company, [
    { name: 'Bea', role: 'admin', unitId: tree.sedeNorte },
    { name: 'Rosa', role: 'admin', unitId: company.id },
  ])
  await openStructure(page, company.slug)

  await page.getByRole('searchbox').fill('alm')

  for (const name of ['Almacén Norte', 'Almacén Sur', 'Sede Norte', 'Sede Sur'])
    await expect(unitRow(page, name)).toBeVisible()
  for (const name of ['Oficina Norte', 'Finanzas']) await expect(unitRow(page, name)).toHaveCount(0)

  await page.getByRole('searchbox').fill('')
  await page.getByRole('button', { name: 'Filtros' }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('checkbox', { name: /Sin administrador/ }).click()
  await panel.getByRole('button', { name: /^Mostrar/ }).click()

  for (const name of ['Sede Sur', 'Almacén Sur', 'Finanzas'])
    await expect(unitRow(page, name)).toBeVisible()
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte', 'Archivo'])
    await expect(unitRow(page, name)).toHaveCount(0)
})

test('@id:companies-73-22 the «Accesos» tab of Sede Norte shows who has an access only here, five first, and who reaches it from above', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await addPeople(
    company,
    PEOPLE.map((name) => ({
      name,
      role: 'member' as const,
      unitId: tree.sedeNorte,
    })),
  )
  await openStructure(page, company.slug)
  const record = await openRecord(page, 'Sede Norte')

  await record.getByRole('tab', { name: 'Accesos' }).click()

  const panel = record.getByRole('tabpanel')
  await expect(panel.getByText('Quién tiene acceso solo aquí')).toBeVisible()
  await expect(panel.getByRole('searchbox')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Ver 2 más' })).toBeVisible()
  let shown = 0
  for (const name of PEOPLE) if (await panel.getByText(name, { exact: true }).isVisible()) shown++
  expect(shown).toBe(5)
  // Ana owns the whole company: she reaches Sede Norte through it.
  await expect(panel).toContainText('Ana')
  await expect(panel).toContainText('Northwind Logistics')
  await expect(panel.getByRole('button', { name: /Gestionar/ })).toHaveCount(0)
  await expect(panel.getByRole('link', { name: /Gestionar/ })).toHaveCount(0)

  await panel.getByRole('button', { name: 'Ver 2 más' }).click()
  for (const name of PEOPLE) await expect(panel.getByText(name, { exact: true })).toBeVisible()
})
