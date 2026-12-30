import { expect, type Locator, type Page } from '@playwright/test'
import { signInWithCode } from '../../../../../../e2e/support/acceptance-support'
import { signedInAs, sql } from '../company-history/company-history.test-support'
import { toast } from '../structure/structure.page.test-support'
import { addPeople, type Company, ownNorthwind } from '../structure.test-support'

// Ticket #410, Empresa › Equipo: its pieces by role and accessible name, and the people of the examples. Only an accepted
// invitation brings someone in, so other people and their first accesses are written into the local databases.

export const LOCAL_ONLY = 'the roles of other people are written into the local databases'

type Person = Parameters<typeof addPeople>[1][number]

// Northwind with its units, the page signed in as its owner.
export async function northwindTree(page: Page) {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')

  return { company, tree }
}

// Someone of the company with one access, and a session of theirs.
export async function addPerson(company: Company, person: Person) {
  const [email = ''] = await addPeople(company, [person])

  return { email, ...(await signedInAs(email)) }
}

// One more access for someone who is already in the company.
export async function giveAccess(
  company: Company,
  { userId, role, unitId }: { userId: string; role: Person['role']; unitId: string },
) {
  await sql(
    `INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) SELECT '${crypto.randomUUID()}', tenant_id, id, '${role}', '${unitId}', created_at FROM core_member WHERE tenant_id = '${company.id}' AND user_id = '${userId}'`,
  )
}

export async function signInAs(page: Page, email: string) {
  await page.context().clearCookies()
  await signInWithCode(page, email)
}

export async function expectTeam(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Equipo' })).toBeVisible()
}

export async function openTeam(page: Page, slug: string) {
  await page.goto(`/c/${slug}/team`)
  await expectTeam(page)
}

// The rows of people, without the header. They stay in the page behind an open drawer, which may hide them from
// the accessibility tree.
export const people = (page: Page) =>
  page
    .getByRole('row', { includeHidden: true })
    .filter({ has: page.getByRole('cell', { includeHidden: true }) })

export const personRow = (page: Page, name: string) =>
  people(page).filter({ has: page.getByRole('link', { name, exact: true, includeHidden: true }) })

// The «Acceso» cell of a row, by the role it says.
export const accessCell = (row: Locator, role: string) =>
  row.getByRole('cell').filter({ hasText: role })

// The name alone: the person's card is a dialog too, «Resumen de …».
export const recordOf = (page: Page, name: string) =>
  page.getByRole('dialog', { name, exact: true })

export async function openPerson(page: Page, name: string) {
  await personRow(page, name).getByRole('link', { name, exact: true }).click()
  const record = recordOf(page, name)
  await expect(record).toBeVisible()

  return record
}

// The accesses in the record of a person or of an invitation (#413, #692).
export const blockOf = (record: Locator) => record.getByRole('group', { name: 'Dar acceso' })
export const roleIn = (record: Locator, unit: string) =>
  record.getByRole('combobox', { name: `Rol en ${unit}`, exact: true })
export const removeIn = (record: Locator, access: string) =>
  record.getByRole('button', { name: `Quitar ${access}`, exact: true })

export async function give(record: Locator, { role, unit }: { role: string; unit: string }) {
  const block = blockOf(record)
  await block.getByLabel('Rol').selectOption(role)
  await block.getByLabel('Dónde').click()
  // Folded inside its parent: found by its name.
  await record.page().getByRole('searchbox', { name: 'Buscar unidad' }).fill(unit)
  await record
    .page()
    .getByRole('menuitemradio', { name: new RegExp(unit) })
    .click()
  await block.getByRole('button', { name: 'Guardar' }).click()
}

export const undo = (page: Page, text: string) =>
  toast(page, text).getByRole('button', { name: 'Deshacer', exact: true }).click()

// The figures are the person's preference: folded, their summary button unfolds them.
export async function figures(page: Page) {
  const group = page.getByRole('radiogroup', { name: 'Cifras' })
  if (!(await group.isVisible()))
    await page.getByRole('button', { name: /Propietarios y administradores/ }).click()
  await expect(group).toBeVisible()

  return group
}
