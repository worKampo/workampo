import { expect, type Page, test } from '@playwright/test'
import { signInWithCode } from '../../../../../../e2e/support/acceptance-support'
import { signedInAs } from '../company-history/company-history.test-support'
import { addPeople, isStaging, ownNorthwind } from '../structure.test-support'
import { openRecord, openStructure } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #597: the tab «Historial» of a unit's record. The roles of other people are written into the local shard.
const LOCAL_ONLY = 'the roles of other people are written into the local database'

async function openHistoryTab(page: Page, slug: string) {
  await openStructure(page, slug)
  const record = await openRecord(page, 'Sede Norte')
  await record.getByRole('tab', { name: 'Historial' }).click()

  return record
}

test('@id:companies-597-3 «Ver todo» from Sede Norte shows its changes and those of Almacén Norte', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const record = await openHistoryTab(page, company.slug)

  await record.getByRole('link', { name: 'Ver todo el historial de esta unidad' }).click()

  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/history\\?.*${tree.sedeNorte}`))
  const rows = page.getByRole('table').getByRole('row')
  await expect(rows.filter({ hasText: 'Sede Norte' })).not.toHaveCount(0)
  await expect(rows.filter({ hasText: 'Almacén Norte' })).not.toHaveCount(0)
  await expect(rows.filter({ hasText: 'Sede Sur' })).toHaveCount(0)
})

test("@id:companies-597-4 Lucía's rename of Almacén Norte shows in the tab of Sede Norte, with who and when", async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const [email = ''] = await addPeople(company, [
    { name: 'Lucía', role: 'admin', unitId: company.id },
  ])
  const lucia = await signedInAs(email)
  const renamed = await lucia.api.patch(`/api/t/${company.slug}/units/${tree.almacenNorte}`, {
    data: { name: 'Almacén Norte 2' },
  })
  expect(renamed.status()).toBe(200)

  const record = await openHistoryTab(page, company.slug)

  const latest = record.getByRole('list', { name: 'Últimos cambios' }).getByRole('listitem')
  await expect(latest.first()).toContainText('Renombró la unidad')
  await expect(latest.first()).toContainText('Almacén Norte')
  await expect(latest.first()).toContainText('Lucía')
  await expect(latest.first().locator('time')).toBeVisible()
})

for (const [who, role, root] of [
  ['an Administrator of only Sede Norte', 'admin', false],
  ['a Miembro', 'member', true],
  ['a Lector', 'viewer', true],
] as const) {
  test(`@id:companies-597-5 ${who} has no tab «Historial» in Sede Norte, which its owner has`, async ({
    page,
  }) => {
    test.skip(isStaging, LOCAL_ONLY)
    const { company, tree } = await ownNorthwind(page)
    if (!tree) throw new Error('no tree')
    const unitId = root ? company.id : tree.sedeNorte
    const [email = ''] = await addPeople(company, [{ name: 'Iván', role, unitId }])
    await openStructure(page, company.slug)
    const own = await openRecord(page, 'Sede Norte')
    await expect(own.getByRole('tab', { name: 'Historial' })).toBeVisible()

    await page.context().clearCookies()
    await signInWithCode(page, email)
    await page.goto(`/c/${company.slug}/structure?unit=${tree.sedeNorte}&pane=history`)

    const record = page.getByRole('dialog', { name: 'Sede Norte' })
    await expect(record).toBeVisible()
    await expect(record.getByRole('tab', { name: 'Historial' })).toHaveCount(0)
    await expect(record.getByRole('list', { name: 'Últimos cambios' })).toHaveCount(0)
  })
}
