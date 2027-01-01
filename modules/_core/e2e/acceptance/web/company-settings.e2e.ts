import { expect, test } from '@playwright/test'
import { MOBILE, openOwnCompanyAt, random } from './company-shell/company-shell.test-support'
import {
  addPerson,
  LOCAL_ONLY,
  northwindTree,
  signInAs,
} from './company-team/company-team.test-support'
import { isStaging } from './structure.test-support'

test.use({ locale: 'es-ES' })

// Tickets #303, #809 and #841: Empresa › Configuración, from the menu to what everyone sees. Who may not, the names refused and the
// failures are proved next to the page and the API.
test('@id:companies-303-1 @id:companies-303-6 @id:companies-303-7 @id:companies-809-1 @id:companies-841-2 the owner changes the name, the time zone and the default language of the company, and reads its whole address on a phone', async ({
  page,
}) => {
  test.slow() // It waits for the queue that writes the entry of the name.
  // As long as an address may be, 40, with no hyphen near its end to break at.
  const slug = `e2e-${'northwind'.repeat(3)}x${random()}`
  await openOwnCompanyAt(page, { name: 'Northwind', slug })
  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: 'Empresa', exact: true }).click()
  await sidebar.getByRole('link', { name: 'Configuración' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Configuración de Empresa' }),
  ).toBeVisible()

  const name = page.getByRole('textbox', { name: 'Nombre de la empresa' })
  await name.fill('Northwind Logistics')
  await name.press('Enter')

  await expect(page.getByText('Nombre guardado')).toBeVisible()
  await expect(sidebar.getByText('Northwind Logistics', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/c/${slug}/settings$`))
  await page.goto(`/c/${slug}/structure`)
  await expect(page.getByRole('main').getByText('Northwind Logistics').first()).toBeVisible()
  // The entry of the name comes after the change, by a queue.
  await expect(async () => {
    await page.goto(`/c/${slug}/history`)
    await expect(page.getByText('Cambió el nombre de la empresa').first()).toBeVisible({
      timeout: 8_000,
    })
  }).toPass({ timeout: 45_000 })

  await page.goto(`/c/${slug}/settings`)
  const timeZone = page.getByRole('combobox', { name: 'Zona horaria' })
  await timeZone.selectOption({ label: 'Canarias' })
  await expect(page.getByText('Zona horaria guardada')).toBeVisible()
  await page.reload()
  await expect(timeZone).toHaveValue('Atlantic/Canary')
  await page.goto(`/c/${slug}/history`)
  await expect(page.getByText('Cambió la zona horaria').first()).toBeVisible()

  // A new account has chosen no language, so whoever changes the company's sees it at once, and after a reload.
  await page.goto(`/c/${slug}/settings`)
  await page.getByRole('radio', { name: 'English' }).click()

  await expect(page.getByText('Default language saved')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Company settings' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  // On a phone the address goes on in another line: not cut, nor under its button, nor wider than the page.
  await page.setViewportSize(MOBILE)
  const address = page.getByText(`${new URL(page.url()).host}/c/${slug}`, { exact: true })
  await expect(address).toBeVisible()
  const shown = await address.evaluate((node) => {
    const text = document.createRange()
    text.selectNodeContents(node)
    return {
      lines: new Set([...text.getClientRects()].map(({ top }) => top)).size,
      cut: node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight,
      end: text.getBoundingClientRect().right,
      page: document.documentElement.scrollWidth,
    }
  })
  const copy = await page.getByRole('button', { name: 'Copy address' }).boundingBox()
  expect(shown.lines).toBeGreaterThan(1)
  expect(shown.cut).toBe(false)
  expect(shown.end).toBeLessThanOrEqual(copy?.x ?? 0)
  expect(shown.page).toBeLessThanOrEqual(MOBILE.width)
})

// Ticket #360: from the button to what each of the two has afterwards. Its other states are proved next to the page.
test('@id:companies-360-1 @id:companies-360-2 @id:companies-360-6 the owner gives the company to an administrator, who can then give it to someone else', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow() // Three accounts.
  const { company, tree } = await northwindTree(page)
  const luis = await addPerson(company, { name: 'Luis Pérez', role: 'admin', unitId: company.id })
  await addPerson(company, { name: 'Marta Gil', role: 'admin', unitId: tree.sedeNorte })
  const settings = `/c/${company.slug}/settings`
  const ask = page.getByRole('button', { name: 'Transferir la propiedad…' })
  const dialog = page.getByRole('dialog', { name: 'Transferir la propiedad' })
  const name = page.getByRole('textbox', { name: 'Nombre de la empresa' })

  await page.goto(settings)
  await ask.click()
  await expect(dialog.getByRole('radio')).toHaveCount(1)
  await dialog.getByText('Luis Pérez').click()
  await dialog.getByRole('button', { name: 'Transferir a Luis' }).click()

  await expect(
    page.getByText('Luis Pérez es ahora el propietario. Tú eres administrador.'),
  ).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(ask).toBeHidden()
  await page.reload()
  await expect(name).toBeVisible()
  await expect(ask).toBeHidden()
  await page.goto(`/c/${company.slug}/history`)
  await expect(page.getByText('Pasó la propiedad').first()).toBeVisible()

  await signInAs(page, luis.email)
  await page.goto(settings)
  await ask.click()
  await expect(dialog.getByRole('radio', { name: 'Ana', exact: true })).toBeVisible()
})
