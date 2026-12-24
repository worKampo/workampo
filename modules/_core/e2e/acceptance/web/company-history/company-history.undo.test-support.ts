import { type APIRequestContext, expect, type Page, type Response } from '@playwright/test'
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

export const undoButton = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Deshacer', exact: true })

export const rowsWith = (page: Page, ...texts: string[]) =>
  texts.reduce(
    (rows, text) => rows.filter({ hasText: text }),
    page.getByRole('table').getByRole('row', { includeHidden: true }),
  )

const isDetail = (response: Response) =>
  response.request().method() === 'GET' && /\/api\/t\/[^/]+\/history\/[^/?]+$/.test(response.url())

// Runs what shows a record and returns once its detail is on screen. «Deshacer» comes only with the detail, and nothing
// else is sure to: what the list knows shows before. So, after the response, a frame and the task after it.
export async function withDetail(page: Page, show: () => Promise<unknown>) {
  const arrives = page.waitForResponse(isDetail)
  await show()
  const response = await arrives
  expect(response.status()).toBe(200)
  await response.finished()
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))))
}

// Presses «Deshacer» of the record and returns once the server has undone: the button goes before that.
export async function pressUndo(page: Page) {
  const undone = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith('/undo'),
  )
  await undoButton(page).click()
  expect((await undone).status()).toBe(200)
}

// Opens the record of the only row with these texts, by «Cuándo», a cell with nothing of its own to press.
export async function openEntry(page: Page, ...texts: [string, ...string[]]) {
  const row = rowsWith(page, ...texts)
  await expect(row).toHaveCount(1)
  await withDetail(page, () => row.getByRole('cell').first().click())
  const record = page.getByRole('dialog', { name: texts[0] })
  await expect(record.getByRole('heading', { name: 'Qué pasó' })).toBeVisible()

  return record
}
