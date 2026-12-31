import { expect, type Page, test } from '@playwright/test'
import { addPeople, isStaging, ownNorthwind } from '../structure.test-support'
import { insertRemoval } from './company-history.removal.test-support'
import { signedInAs } from './company-history.test-support'

test.use({ locale: 'es-ES' })

// Ticket #597: the filters of Empresa › Historial. The roles of other people and some entries are written into the
// local databases.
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

  return { company }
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
