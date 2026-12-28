import { expect, type Page, test } from '@playwright/test'
import { rowsWith } from '../company-history/company-history.undo.test-support'
import { toast } from '../structure/structure.page.test-support'
import {
  acceptWithCode,
  browserOf,
  emailFor,
  inviteByApi,
  linkOf,
  press,
} from './company-team.invite.test-support'
import {
  accessCell,
  give,
  northwindTree,
  openPerson,
  openTeam,
  personRow,
  removeIn,
  roleIn,
  undo,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #692: the accesses of a pending invitation, from its record to the company of who accepts it.

// The record of Luis's invitation, Miembro in Sede Norte, open from the owner's list.
async function openInvited(page: Page) {
  const { company, tree } = await northwindTree(page)
  const email = emailFor('luis')
  const id = await inviteByApi(page, { company, unitId: tree.sedeNorte, email })
  await openTeam(page, company.slug)

  return { company, email, id, record: await openPerson(page, email) }
}

test('@id:companies-692-1 @id:companies-692-2 @id:companies-692-5 @id:companies-692-7 @id:companies-692-8 its accesses change with the same link, who accepts sees them all and enters with them, and the history says it', async ({
  page,
  browser,
}) => {
  test.slow()
  const { company, email, id, record } = await openInvited(page)
  const link = await linkOf(page, { company, id })
  if (!link) throw new Error('the invitation has no link')
  const given = record.getByRole('region', { name: 'Entrará con' })
  await expect(removeIn(record, 'Miembro en Sede Norte')).toHaveAttribute('aria-disabled', 'true')

  await given.getByRole('button', { name: 'Dar acceso' }).click()
  await give(record, { role: 'Administrador', unit: 'Almacén Sur' })
  await expect(
    toast(page, `${email} tiene acceso a Sede Sur › Almacén Sur como Administrador`),
  ).toBeVisible()
  await expect(given.getByRole('listitem')).toHaveCount(2)
  await expect(record.getByRole('button', { name: 'Guardar' })).toHaveCount(0)

  await roleIn(record, 'Sede Norte').selectOption('Lector')
  await expect(toast(page, `${email} es ahora Lector en Sede Norte`)).toBeVisible()

  await removeIn(record, 'Administrador en Sede Sur › Almacén Sur').click()
  const removed = 'Acceso a Sede Sur › Almacén Sur quitado'
  await expect(toast(page, removed)).toBeVisible()
  await expect(given.getByRole('listitem')).toHaveCount(1)
  await undo(page, removed)
  await expect(given.getByRole('listitem')).toHaveCount(2)
  expect(await linkOf(page, { company, id })).toBe(link)
  await record.getByRole('button', { name: 'Cerrar' }).click()
  await expect(accessCell(personRow(page, email), 'Administrador')).toContainText('+1')

  const theirs = await browserOf(browser)
  await theirs.goto(new URL(link).pathname)
  await expect(theirs.getByText('con estos accesos:')).toBeVisible()
  await expect(theirs.getByRole('listitem')).toHaveCount(2)
  await expect(theirs.getByRole('listitem').filter({ hasText: 'Sede Norte' })).toContainText(
    'Lector',
  )
  await expect(theirs.getByRole('listitem').filter({ hasText: 'Almacén Sur' })).toContainText(
    'Administrador',
  )
  await acceptWithCode(theirs, email)
  await theirs.getByLabel('Tu nombre').fill('Luis Vega')
  await press(theirs, 'Entrar en Northwind Logistics')
  await expect(theirs.getByText('Ya estás en Northwind Logistics.', { exact: true })).toBeVisible()

  await openTeam(page, company.slug)
  const joined = await openPerson(page, 'Luis Vega')
  await joined.getByRole('tab', { name: 'Accesos (2)' }).click()
  await expect(roleIn(joined, 'Sede Norte')).toHaveValue('viewer')
  await expect(roleIn(joined, 'Sede Sur › Almacén Sur')).toHaveValue('admin')

  await page.goto(`/c/${company.slug}/history`)
  for (const action of ['Dio acceso', 'Cambió el rol', 'Quitó acceso'])
    await expect(rowsWith(page, action, email)).toHaveCount(1)
})

test('@id:companies-692-6 cancelled with its record open, a change is not saved and it says so', async ({
  page,
}) => {
  const { company, email, id, record } = await openInvited(page)
  const cancelled = await page.request.post(`/api/t/${company.slug}/invitations/${id}/cancel`, {
    data: {},
  })
  expect(cancelled.status()).toBe(204)

  await roleIn(record, 'Sede Norte').selectOption('Lector')

  await expect(
    page.getByRole('alert').filter({ hasText: 'Esta invitación ya no está pendiente' }),
  ).toBeVisible()
  await expect(record).toBeHidden()
  await expect(personRow(page, email)).toHaveCount(0)
})
