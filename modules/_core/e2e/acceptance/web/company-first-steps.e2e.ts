import { expect, test } from '@playwright/test'
import { openOwnCompany } from './company-shell/company-shell.test-support'
import { createButton, emailFor, fillInvite } from './company-team/company-team.invite.test-support'

test.use({ locale: 'es-ES' })

// Ticket #361: from a company just created to its home with nothing left to do. Who does not see the steps, and what
// counts as done, are proved next to the page and the API.
test('@id:companies-361-1 @id:companies-361-3 @id:companies-361-6 @id:companies-361-7 @id:companies-361-8 @id:companies-830-1 @id:companies-830-3 the owner of a new company does its first steps', async ({
  page,
}) => {
  const { slug } = await openOwnCompany(page, 'Acme')
  const main = page.getByRole('main')
  const title = main.getByRole('button', { name: 'Primeros pasos' })
  const card = (name: string) =>
    main.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) })
  const fine = card('Revisa tu empresa').getByRole('button', { name: 'Está bien así' })

  // Folded, it stays so after a reload, and the line of the greeting unfolds it.
  await expect(fine).toBeInViewport()
  await title.click()
  await expect(fine).not.toBeInViewport()
  await page.reload()
  await expect(title).toHaveAttribute('aria-expanded', 'false')
  await expect(main.getByRole('img', { name: '0 de 3 hechos' })).toBeVisible()
  await main.getByRole('button', { name: 'Te quedan 3 pasos para ponerla en marcha' }).click()
  await expect(fine).toBeInViewport()
  await expect(title).toBeFocused()

  await fine.click()
  await expect(main.getByText('Hecho', { exact: true })).toBeVisible()
  await card('Organiza tu estructura').getByRole('button', { name: 'Está bien así' }).click()
  await expect(
    main.getByRole('button', { name: 'Te queda 1 paso para ponerla en marcha' }),
  ).toBeVisible()
  await page.goto(`/c/${slug}/history`)
  await expect(page.getByText('Dio por buenos los datos de la empresa').first()).toBeVisible()
  await expect(page.getByText('Dio por buena la estructura').first()).toBeVisible()

  await page.goto(`/c/${slug}`)
  await main.getByRole('link', { name: 'Invitar miembros' }).click()
  const drawer = page.getByRole('dialog', { name: 'Invitar miembros' })
  await fillInvite(drawer, { emails: [emailFor('marta')], unit: 'Acme' })
  await createButton(drawer, 1).click()
  await expect(drawer.getByText('1 invitación creada.')).toBeVisible()

  await page.goto(`/c/${slug}`)
  await expect(main.getByText('Todo en orden')).toBeVisible()
  await expect(title).toBeHidden()
})
