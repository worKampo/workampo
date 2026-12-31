import { expect, test } from '@playwright/test'
import { createButton, emailFor, fillInvite, openInvite } from './company-team.invite.test-support'
import { northwindTree, people, personRow, recordOf } from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #411: the invitations once in Empresa › Equipo and in the history.

test('@id:companies-411-6 inviting, renewing and cancelling are in the history with who, to whom, with which access and when', async ({
  page,
}) => {
  test.slow()
  const { company } = await northwindTree(page)
  const email = emailFor('ana')
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails: [email] })
  await createButton(drawer, 1).click()
  await drawer.getByRole('button', { name: 'Hecho' }).click()

  await page.getByRole('button', { name: `Acciones de ${email}`, exact: true }).click()
  await page.getByRole('menuitem', { name: 'Renovar enlace' }).click()
  await expect(page.getByText(/Enlace (nuevo copiado|renovado)/)).toBeVisible()

  await personRow(page, email).getByRole('link', { name: email, exact: true }).click()
  await recordOf(page, email).getByRole('button', { name: 'Cancelar invitación' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar invitación' }).click()
  await expect(personRow(page, email)).toHaveCount(0)

  await page.goto(`/c/${company.slug}/history`)

  for (const action of ['Invitó', 'Renovó la invitación', 'Canceló la invitación']) {
    const entry = people(page).filter({ has: page.getByText(action, { exact: true }) })
    await expect(entry).toHaveCount(1)
    await expect(entry).toContainText('Ana')
    await expect(entry).toContainText(email)
    await expect(entry).toContainText('Sede Norte')
    await expect(entry.locator('time').first()).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}/)
  }
  await people(page)
    .filter({ has: page.getByText('Invitó', { exact: true }) })
    .getByText('Invitó', { exact: true })
    .click()
  await expect(page.getByRole('dialog')).toContainText('Miembro')
})
