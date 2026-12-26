import { expect, test } from '@playwright/test'
import { sql } from '../company-history/company-history.test-support'
import { isStaging } from '../structure.test-support'
import {
  createButton,
  emailFor,
  fillInvite,
  inviteByApi,
  linkOf,
  openInvite,
} from './company-team.invite.test-support'
import {
  addPerson,
  LOCAL_ONLY,
  northwindTree,
  openPerson,
  openTeam,
  people,
  personRow,
  recordOf,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #411: the invitations once in Empresa › Equipo, in the history and in who joined with one.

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

test('@id:companies-411-9 «Renovar enlace» over an invitation and a person renews only the invitation, and offers no cancelling', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  await addPerson(company, { name: 'Aisha Bello', role: 'viewer', unitId: tree.finanzas })
  const email = emailFor('ana')
  const id = await inviteByApi(page, { company, unitId: tree.sedeNorte, email })
  const before = await linkOf(page, { company, id })
  await openTeam(page, company.slug)

  for (const name of [email, 'Aisha Bello'])
    await page.getByRole('checkbox', { name: `Seleccionar ${name}`, exact: true }).check()
  const renew = page.getByRole('button', { name: 'Renovar enlace' })
  await expect(renew).toBeVisible()
  await expect(page.getByRole('button', { name: /Cancelar invitaci/ })).toHaveCount(0)

  await renew.click()

  await expect.poll(() => linkOf(page, { company, id })).not.toBe(before)
  expect(await linkOf(page, { company, id })).toContain('/invite/')
  await expect(personRow(page, 'Aisha Bello')).toBeVisible()
  await expect(personRow(page, email)).toContainText('Caduca en 7 días')
  await expect(page.getByText(/No se ha podido renovar|Ninguna de las seleccionadas/)).toHaveCount(
    0,
  )
})

test('@id:companies-411-15 the record of who joined with an invitation says who invited them, and of nobody else', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const marta = await addPerson(company, {
    name: 'Marta Ruiz',
    role: 'member',
    unitId: tree.sedeNorte,
  })
  await addPerson(company, { name: 'Bea', role: 'member', unitId: tree.sedeSur })
  const id = await inviteByApi(page, { company, unitId: tree.sedeNorte, email: emailFor('marta') })
  // As accepting it will leave it (#412): no token, and who joined with it.
  await sql(
    `UPDATE core_invitation SET status = 'accepted', token = NULL, accepted_user_id = '${marta.userId}' WHERE id = '${id}'`,
  )
  await openTeam(page, company.slug)

  const record = await openPerson(page, 'Marta Ruiz')

  await expect(record.getByText('Se unió')).toBeVisible()
  await expect(record.getByText('Invitado por')).toBeVisible()
  await expect(record.getByRole('button', { name: 'Resumen de Ana', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(record).toBeHidden()

  const other = await openPerson(page, 'Bea')
  await expect(other.getByText('Se unió')).toBeVisible()
  await expect(other.getByText('Invitado por')).toHaveCount(0)
})
