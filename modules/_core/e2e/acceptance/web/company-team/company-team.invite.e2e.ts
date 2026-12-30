import { expect, type Locator, type Page, test } from '@playwright/test'
import { sql } from '../company-history/company-history.test-support'
import { isStaging } from '../structure.test-support'
import {
  createButton,
  downloadButton,
  downloadedLinks,
  emailFor,
  emailsField,
  fillInvite,
  handOff,
  invitationsOf,
  openInvite,
  role,
  tag,
} from './company-team.invite.test-support'
import { reachInvitationLimit } from './company-team.limit.test-support'
import {
  addPerson,
  LOCAL_ONLY,
  northwindTree,
  personRow,
  signInAs,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #411: inviting from Empresa › Equipo, with no emails sent.

const LINK = /\/invite\/[A-Za-z0-9_-]+/
const HEADER = ['Email', 'Rol', 'Unidad', 'Enlace de invitación', 'Caduca']

// The text of a read-only field, whether it is a form control or a box.
const textOf = (field: Locator) =>
  field.evaluate((element) =>
    'value' in element ? String(element.value) : (element.textContent ?? ''),
  )

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

test('@id:companies-411-1 inviting two people ends on the CSV of their links, and both are in Equipo', async ({
  page,
}) => {
  const { company } = await northwindTree(page)
  const emails = [emailFor('ana'), emailFor('luis')]
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails })

  await createButton(drawer, 2).click()

  await expect(drawer).toContainText('2 invitaciones creadas.')
  await expect(downloadButton(drawer)).toBeVisible()
  await expect(handOff(drawer)).toHaveCount(0)
  const [header, ...rows] = await downloadedLinks(drawer)
  expect(header).toEqual(HEADER)
  const sorted = rows.toSorted(([a = ''], [b = '']) => a.localeCompare(b))
  expect(sorted).toEqual(
    emails.map((email) => [
      email,
      'Miembro',
      'Sede Norte',
      expect.stringMatching(LINK),
      expect.stringMatching(/\d/),
    ]),
  )
  expect(new Set(rows.map((row) => row[3])).size).toBe(2)

  await drawer.getByRole('button', { name: 'Hecho' }).click()

  await expect(drawer).toHaveCount(0)
  for (const email of emails) {
    await expect(personRow(page, email)).toContainText('Pendiente')
    await expect(personRow(page, email)).toContainText('Caduca en 7 días')
  }
})

test('@id:companies-732-2 reading what a role can do keeps the role chosen and the emails written', async ({
  page,
}) => {
  const { company } = await northwindTree(page)
  const emails = [emailFor('ana'), emailFor('luis')]
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails })
  const icon = drawer.getByRole('button', { name: 'Qué puede hacer un Administrador' })

  await icon.click()
  const dialog = page.getByRole('dialog', { name: 'Qué puede hacer un Administrador' })
  await expect(dialog.getByRole('region', { name: 'Estructura' })).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(dialog).toBeHidden()
  await expect(icon).toBeFocused()
  await expect(role(drawer, 'Miembro')).toBeChecked()
  for (const email of emails) await expect(tag(drawer, email)).toBeVisible()
})

test('@id:companies-411-14 inviting one person shows the message to send by hand, and the CSV too', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const { company } = await northwindTree(page)
  const email = emailFor('ana')
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails: [email] })

  await createButton(drawer, 1).click()

  const box = handOff(drawer)
  await expect(box).toBeVisible()
  const to = box.getByRole('textbox', { name: 'Para' })
  const subject = box.getByRole('textbox', { name: 'Asunto' })
  const message = box.getByRole('textbox', { name: 'Mensaje' })
  await expect(to).toHaveValue(email)
  await expect(subject).toHaveValue(/Northwind Logistics/)
  const [, row = []] = await downloadedLinks(drawer)
  const link = row[3] ?? ''
  expect(link).toMatch(LINK)
  const body = await textOf(message)
  expect(body).toContain(link)

  await box.getByRole('button', { name: 'Copiar la dirección' }).click()
  await expect(page.getByText('Dirección copiada')).toBeVisible()
  expect(await clipboard(page)).toBe(email)
  await box.getByRole('button', { name: 'Copiar el asunto' }).click()
  await expect(page.getByText('Asunto copiado')).toBeVisible()
  expect(await clipboard(page)).toBe(await subject.inputValue())
  await box.getByRole('button', { name: 'Copiar el mensaje' }).click()
  await expect(page.getByText('Mensaje copiado')).toBeVisible()
  expect((await clipboard(page)).replaceAll('\r\n', '\n')).toBe(body)
  const mail = drawer.getByRole('link', { name: 'Abrir en tu email' })
  await expect(mail).toHaveAttribute('href', /^mailto:.+subject=.+&body=.+invite/)
})

test('@id:companies-411-2 addresses that cannot be invited say why, and nothing is created until they are taken away', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const member = await addPerson(company, {
    name: 'Ana Prado',
    role: 'member',
    unitId: tree.sedeNorte,
  })
  const pending = emailFor('eva')
  const fresh = emailFor('luis')
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails: [pending] })
  await createButton(drawer, 1).click()
  await drawer.getByRole('button', { name: 'Hecho' }).click()
  await page.getByRole('button', { name: 'Invitar', exact: true }).click()
  await fillInvite(drawer, { emails: [member.email, pending, fresh] })

  await createButton(drawer, 3).click()

  await expect(drawer.getByText('Esta persona ya está en la empresa.')).toBeVisible()
  await expect(drawer.getByText(/Esta persona ya tiene una invitación\./)).toBeVisible()
  for (const email of [member.email, pending, fresh]) await expect(tag(drawer, email)).toBeVisible()
  expect((await invitationsOf(page, company)).map(({ email }) => email)).toEqual([pending])

  await tag(drawer, member.email).click()
  await tag(drawer, pending).click()
  await createButton(drawer, 1).click()

  await expect(drawer).toContainText('1 invitación creada.')
  expect(await invitationsOf(page, company)).toHaveLength(2)
})

test('@id:companies-411-13 someone still leaving the company cannot be invited yet', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const { email, userId } = await addPerson(company, {
    name: 'Ana Prado',
    role: 'member',
    unitId: tree.sedeNorte,
  })
  // Still leaving: both databases say so until the cleanup ends (#594).
  const leaving = `SET status = 'leaving' WHERE tenant_id = '${company.id}' AND user_id = '${userId}'`
  await sql(`UPDATE core_user_membership ${leaving}`, 'global-local')
  await sql(`UPDATE core_members ${leaving}`)
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails: [email] })

  await createButton(drawer, 1).click()

  await expect(
    drawer.getByText(
      'Esta persona aún está saliendo de la empresa. Podrás invitarla de nuevo en un rato.',
    ),
  ).toBeVisible()
  await expect(tag(drawer, email)).toBeVisible()
  expect(await invitationsOf(page, company)).toHaveLength(0)
})

test('@id:companies-411-7 over the limit of the company, the notice says how many and how often, and the addresses stay', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company } = await northwindTree(page)
  const email = emailFor('ana')
  const drawer = await openInvite(page, company.slug)
  await fillInvite(drawer, { emails: [email] })
  // Reached while the form is open: the server's refusal is what decides.
  await reachInvitationLimit(company)

  await createButton(drawer, 1).click()

  await expect(drawer).toContainText(/invitar hasta [\d.]+ personas cada (\d+ )?(minutos?|horas?)/)
  await expect(tag(drawer, email)).toBeVisible()
  await expect(drawer).not.toContainText('invitación creada')
  expect(await invitationsOf(page, company)).toHaveLength(0)
})

test('@id:companies-411-11 writing adds nothing until Enter', async ({ page }) => {
  const { company } = await northwindTree(page)
  const drawer = await openInvite(page, company.slug)
  const field = emailsField(drawer)

  await field.pressSequentially('yo@test.example')

  await expect(field).toHaveValue('yo@test.example')
  await expect(drawer.getByRole('button', { name: /^Quitar .*@/ })).toHaveCount(0)

  await field.press('Enter')

  await expect(tag(drawer, 'yo@test.example')).toBeVisible()
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
})

test('@id:companies-411-12 pasting several addresses tags the complete ones and leaves the last in the field', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const { company } = await northwindTree(page)
  const drawer = await openInvite(page, company.slug)
  const field = emailsField(drawer)
  await page.evaluate(() => navigator.clipboard.writeText('p1@test.example p2@test.example; p3'))
  await field.focus()

  await field.press('ControlOrMeta+v')

  await expect(tag(drawer, 'p1@test.example')).toBeVisible()
  await expect(tag(drawer, 'p2@test.example')).toBeVisible()
  await expect(drawer.getByRole('button', { name: /^Quitar p/ })).toHaveCount(2)
  await expect(field).toHaveValue('p3')
  await expect(field).toBeFocused()
})

test('@id:companies-411-5 an administrator of Sede Norte is offered only it, what it has inside and the roles to invite with', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const bea = await addPerson(company, { name: 'Bea', role: 'admin', unitId: tree.sedeNorte })
  await signInAs(page, bea.email)

  const drawer = await openInvite(page, company.slug)

  const roles = drawer.getByRole('radiogroup', { name: 'Rol' }).getByRole('radio')
  await expect(roles).toHaveCount(3)
  for (const name of ['Administrador', 'Miembro', 'Lector'])
    await expect(role(drawer, name)).toBeVisible()

  await drawer.getByLabel('Dónde').click()
  const places = page.getByRole('menuitemradio')
  await expect(places).toHaveCount(3)
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte'])
    await expect(places.filter({ hasText: name })).toHaveCount(1)
})
