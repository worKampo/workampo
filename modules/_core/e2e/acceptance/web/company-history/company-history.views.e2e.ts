import { expect, test } from '@playwright/test'
import { ownNorthwind } from '../structure.test-support'

test.use({ locale: 'es-ES' })

// Ticket #396: Empresa › Historial declares no views of its own, so it has one, «Todos los cambios». Creating the
// company writes the changes its table shows.
test('@id:companies-396-5 the views button of Historial offers only «Todos los cambios», and «…» no longer has «Restablecer tabla»', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page, { empty: true })
  await page.goto(`/c/${company.slug}/history`)
  await expect(page.getByRole('table')).toBeVisible()
  const views = page.getByRole('button', { name: 'Vistas', exact: true })

  await views.click()

  const options = page.getByRole('menuitemradio')
  await expect(options).toHaveCount(1)
  // Read by cursor: no count.
  await expect(options).toHaveText('Todos los cambios')
  await expect(options).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')

  // A changed order, which is what brought «Restablecer tabla».
  await page
    .getByRole('columnheader', { name: /Cuándo/ })
    .getByRole('button')
    .click()
  await expect(
    page.getByRole('button', { name: 'Vista: Todos los cambios, editada', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Opciones de la tabla' }).click()

  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem', { name: 'Columnas visibles' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: 'Restablecer tabla' })).toHaveCount(0)
})
