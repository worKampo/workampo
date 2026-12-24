import { expect, type Locator, test } from '@playwright/test'
import { addPeople, isStaging, ownNorthwind } from '../structure.test-support'
import { insertRemoval } from './company-history.removal.test-support'
import { signedInAs } from './company-history.test-support'
import { openEntry, rename, rowsWith } from './company-history.undo.test-support'

test.use({ locale: 'es-ES' })

// Ticket #662: «Más cambios de …» and «Más cambios en …» are icons beside their datum in the record.
const LOCAL_ONLY = 'another person and their entry are written into the local databases'
const RENAMED = 'Renombró la unidad'

async function top(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('not on screen')

  return box.y
}

const label = (record: Locator, text: string) => record.getByText(text, { exact: true })

// Beside the datum: from its label down to the next one, with the slack of a taller icon.
async function expectBetween(link: Locator, { from, to }: { from: Locator; to: Locator }) {
  const y = await top(link)
  expect(y).toBeGreaterThanOrEqual((await top(from)) - 12)
  expect(y).toBeLessThan((await top(to)) - 4)
}

async function expectTooltip(link: Locator, text: string) {
  await link.hover()
  await expect(link.page().getByRole('tooltip').filter({ hasText: text })).toBeVisible()
}

test('@id:companies-662-9 «Más cambios» are icons beside the person in «Sobre» and the unit in «Dónde», or only one in «Sobre» for the unit itself', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  // Several writes into the local databases, each its own wrangler process.
  test.slow()
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const [email = ''] = await addPeople(company, [
    { name: 'Aisha Bello', role: 'viewer', unitId: tree.almacenNorte },
  ])
  const aisha = await signedInAs(email)
  const { id: actorId } = (await (await page.request.get('/api/me')).json()) as { id: string }
  await insertRemoval(company, {
    action: 'core.members.role_assigned',
    consequences: [{ userId: aisha.userId, effect: 'gains', roleKey: 'viewer' }],
    actorId,
    userId: aisha.userId,
    direct: [{ id: tree.almacenNorte, name: 'Almacén Norte' }],
    above: [{ id: tree.sedeNorte, name: 'Sede Norte' }],
  })
  await rename(page.request, { company, unitId: tree.oficinaNorte, name: 'Oficina Norte 2' })
  const history = `/c/${company.slug}/history`
  const openGrant = async () => {
    await page.goto(history)
    await rowsWith(page, 'Aisha Bello').getByRole('cell').first().click()
    const record = page.getByRole('dialog')
    await expect(record.getByRole('heading', { name: 'Consecuencias' })).toBeVisible()

    return record
  }

  const record = await openGrant()
  const about = record.getByRole('link', { name: 'Más cambios de Aisha Bello' })
  const where = record.getByRole('link', { name: 'Más cambios en Almacén Norte' })
  await expect(about).toHaveCount(1)
  await expect(where).toHaveCount(1)
  await expectBetween(about, { from: label(record, 'Sobre'), to: label(record, 'Dónde') })
  await expectBetween(where, {
    from: label(record, 'Dónde'),
    to: record.getByRole('heading', { name: 'Consecuencias' }),
  })
  await expectTooltip(about, 'Más cambios de Aisha Bello')
  await about.click()
  await expect(page).toHaveURL(new RegExp(`about=${aisha.userId}`))
  await expect(rowsWith(page, RENAMED)).toHaveCount(0)

  await (await openGrant()).getByRole('link', { name: 'Más cambios en Almacén Norte' }).click()
  await expect(page).toHaveURL(new RegExp(`unit=${tree.almacenNorte}`))
  await expect(rowsWith(page, 'Aisha Bello')).toHaveCount(1)
  await expect(rowsWith(page, RENAMED)).toHaveCount(0)

  await page.goto(history)
  const renamed = await openEntry(page, RENAMED)
  const unit = renamed.getByRole('link', { name: /^Más cambios/ })
  await expect(unit).toHaveCount(1)
  await expect(unit).toHaveAccessibleName('Más cambios en Oficina Norte 2')
  await expectBetween(unit, { from: label(renamed, 'Sobre'), to: label(renamed, 'Dónde') })
})
