import { type APIRequestContext, expect, type Page } from '@playwright/test'
import { addPeople, type Company, createUnit, ownNorthwind, units } from '../structure.test-support'
import { signedInAs } from './company-history.test-support'

// Ticket #662, «Deshacer»: what its scenarios share. The page is signed in as Ana, the owner.

// Northwind with one unit of its own, hung from the company.
export async function withUnit(page: Page, name: string) {
  const { company } = await ownNorthwind(page, { empty: true })
  const unitId = await createUnit(page.request, {
    slug: company.slug,
    parentId: company.id,
    name,
    kind: 'Área',
  })

  return { company, unitId }
}

// Another person, admin of the whole company, with an API context of their own.
export async function otherAdmin(company: Company, name: string) {
  const [email = ''] = await addPeople(company, [{ name, role: 'admin', unitId: company.id }])

  return signedInAs(email)
}

export async function rename(
  api: APIRequestContext,
  { company, unitId, name }: { company: Company; unitId: string; name: string },
) {
  const response = await api.patch(`/api/t/${company.slug}/units/${unitId}`, { data: { name } })
  expect(response.status()).toBe(200)
}

export async function nameOf(
  page: Page,
  { company, unitId }: { company: Company; unitId: string },
) {
  return (await units(page.request, company.slug)).find((unit) => unit.id === unitId)?.name
}

export const rowsWith = (page: Page, ...texts: string[]) =>
  texts.reduce(
    (rows, text) => rows.filter({ hasText: text }),
    page.getByRole('table').getByRole('row', { includeHidden: true }),
  )

// Opens the record of the only row with these texts, by «Cuándo», a cell with nothing of its own to press.
export async function openEntry(page: Page, ...texts: [string, ...string[]]) {
  const row = rowsWith(page, ...texts)
  await expect(row).toHaveCount(1)
  await row.getByRole('cell').first().click()
  const record = page.getByRole('dialog', { name: texts[0] })
  await expect(record.getByRole('heading', { name: 'Qué pasó' })).toBeVisible()

  return record
}
