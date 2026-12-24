import { expect, type Page, test } from '@playwright/test'
import { addPeople, isStaging, ownNorthwind } from '../structure.test-support'
import { insertRemoval } from './company-history.removal.test-support'
import { insertSupportEntry, signedInAs } from './company-history.test-support'

test.use({ locale: 'es-ES' })

// Ticket #597: the filters of Empresa › Historial, the ones its address brings and the links of a record. The roles
// of other people and some entries are written into the local databases.
const LOCAL_ONLY = 'other people and their entries are written into the local databases'

const rows = (page: Page) => page.getByRole('table').getByRole('row')
const rowWith = (page: Page, text: string) => rows(page).filter({ hasText: text })

// Northwind with the examples' units, and Pablo Ruiz removed, with roles in Finanzas and Almacén Norte.
async function withRemoval(page: Page) {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const [email = ''] = await addPeople(company, [
    { name: 'Pablo Ruiz', role: 'member', unitId: tree.finanzas },
  ])
  const pablo = await signedInAs(email)
  const { id: actorId } = (await (await page.request.get('/api/me')).json()) as { id: string }
  await insertRemoval(company, {
    actorId,
    userId: pablo.userId,
    direct: [
      { id: tree.finanzas, name: 'Finanzas' },
      { id: tree.almacenNorte, name: 'Almacén Norte' },
    ],
    above: [{ id: tree.sedeNorte, name: 'Sede Norte' }],
  })

  return { company, tree, pablo, actorId }
}

test('@id:companies-597-1 filtering «Dónde: Sede Norte» finds the change of Pablo Ruiz, with roles in Finanzas and Almacén Norte', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company } = await withRemoval(page)
  await page.goto(`/c/${company.slug}/history`)
  await expect(rowWith(page, 'Pablo Ruiz')).toHaveCount(1)
  await expect(rowWith(page, 'Sede Sur')).not.toHaveCount(0)

  await page.getByRole('button', { name: 'Filtros' }).click()
  const filters = page.getByRole('dialog', { name: 'Filtros' })
  await filters.getByRole('button', { name: /^Dónde:/ }).click()
  await filters.getByRole('checkbox', { name: /^Sede Norte/ }).check()
  await filters.getByRole('button', { name: /^Mostrar/ }).click()

  await expect(rowWith(page, 'Sede Sur')).toHaveCount(0)
  await expect(rowWith(page, 'Pablo Ruiz')).toHaveCount(1)
  await expect(page).toHaveURL(/f\.unitId=/)
})

test('@id:companies-597-2 «f.area=support», «about» and «unit» in the address arrive applied and can be removed', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree, pablo, actorId } = await withRemoval(page)
  await insertSupportEntry(company, { actorId, reason: 'Ticket de soporte 7' })
  const history = `/c/${company.slug}/history`
  const remove = () => page.getByRole('button', { name: 'Quitar filtros' }).first().click()
  const data = rows(page).filter({ has: page.getByRole('cell') })

  await page.goto(`${history}?f.area=support`)
  await expect(data).toHaveCount(1)
  await expect(data).toContainText('Soporte de worKampo')
  await expect(page.getByRole('button', { name: 'Filtros: Soporte' })).toBeVisible()
  await remove()
  await expect(rowWith(page, 'Pablo Ruiz')).toHaveCount(1)
  await expect(page).not.toHaveURL(/f\.area/)

  await page.goto(`${history}?about=${pablo.userId}`)
  await expect(data).toHaveCount(1)
  await expect(data).toContainText('Pablo Ruiz')
  await remove()
  await expect(rowWith(page, 'Sede Sur')).not.toHaveCount(0)
  await expect(page).not.toHaveURL(/about=|f\.targetId/)

  await page.goto(`${history}?unit=${tree.sedeSur}`)
  await expect(rowWith(page, 'Sede Sur')).not.toHaveCount(0)
  await expect(rowWith(page, 'Pablo Ruiz')).toHaveCount(0)
  await remove()
  await expect(rowWith(page, 'Pablo Ruiz')).toHaveCount(1)
  await expect(page).not.toHaveURL(/unit=|f\.unitId/)
})

test('@id:companies-597-6 the record of a change leads to «Más cambios de» its person and «Más cambios en» its unit', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree, pablo } = await withRemoval(page)
  const openRemoval = async () => {
    await page.goto(`/c/${company.slug}/history`)
    // «Cuándo», a cell with nothing of its own to press.
    await rowWith(page, 'Pablo Ruiz').getByRole('cell').first().click()

    return page.getByRole('dialog')
  }

  await (await openRemoval()).getByRole('link', { name: 'Más cambios de Pablo Ruiz' }).click()
  await expect(page).toHaveURL(new RegExp(`about=${pablo.userId}`))
  await expect(rows(page).filter({ has: page.getByRole('cell') })).toHaveCount(1)

  await (await openRemoval()).getByRole('link', { name: 'Más cambios en Finanzas' }).click()
  await expect(page).toHaveURL(new RegExp(`unit=${tree.finanzas}`))
  await expect(rowWith(page, 'Pablo Ruiz')).toHaveCount(1)
  await expect(rowWith(page, 'Sede Sur')).toHaveCount(0)
})
