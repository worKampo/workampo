import { expect, test } from '@playwright/test'
import { openRecord, openStructure } from '../structure/structure.page.test-support'
import { addPeople, isStaging } from '../structure.test-support'
import {
  addPerson,
  expectTeam,
  LOCAL_ONLY,
  northwindTree,
  people,
  personRow,
  recordOf,
  signInAs,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #410: the ways into Empresa › Equipo from the accesses of a unit and from the card of a person.

test('@id:companies-410-9 «Gestionar» in the accesses of Almacén Norte opens Equipo filtered by it, and the filter can be removed', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const [bea = ''] = await addPeople(company, [
    { name: 'Bea', role: 'admin', unitId: tree.sedeNorte },
    { name: 'Dani', role: 'member', unitId: tree.almacenNorte },
  ])
  await signInAs(page, bea)
  await openStructure(page, company.slug)
  const unit = await openRecord(page, 'Almacén Norte')
  await unit.getByRole('tab', { name: 'Accesos' }).click()

  await unit.getByRole('link', { name: 'Gestionar los accesos en Equipo' }).click()

  await expectTeam(page)
  await expect(page).toHaveURL(
    new RegExp(`/c/${company.slug}/team\\?.*f\\.unit=${tree.almacenNorte}`),
  )
  await expect(personRow(page, 'Dani')).toBeVisible()
  await expect(people(page)).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^Filtros: .*Almacén Norte/ })).toBeVisible()
  await page.getByRole('button', { name: 'Quitar filtros' }).first().click()
  await expect(personRow(page, 'Bea')).toBeVisible()
  await expect(page).not.toHaveURL(/f\.unit/)
})

test('@id:companies-410-10 a person of the accesses of Almacén Norte opens their record in Equipo, and their avatar still opens the card', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const ana = await addPerson(company, {
    name: 'Ana Prado',
    role: 'member',
    unitId: tree.almacenNorte,
  })
  await openStructure(page, company.slug)
  const unit = await openRecord(page, 'Almacén Norte')
  await unit.getByRole('tab', { name: 'Accesos' }).click()
  await unit.getByRole('button', { name: 'Resumen de Ana Prado' }).click()
  const card = page.getByRole('dialog', { name: 'Resumen de Ana Prado' })
  await expect(card).toContainText(ana.email)
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()

  // The row itself, at its right end, on the role badge: neither the name nor the avatar.
  const row = unit.getByRole('listitem').filter({ hasText: 'Ana Prado' })
  const box = await row.boundingBox()
  if (!box) throw new Error('no row')
  await row.click({ position: { x: box.width - 24, y: box.height / 2 } })

  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/team\\?.*member=${ana.userId}`))
  await expect(recordOf(page, 'Ana Prado')).toContainText(ana.email)
})

test('@id:companies-410-11 «Ver en Equipo» in the card of a person of the history opens their record', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const ana = await addPerson(company, {
    name: 'Ana Prado',
    role: 'admin',
    unitId: tree.sedeNorte,
  })
  const renamed = await ana.api.patch(`/api/t/${company.slug}/units/${tree.almacenNorte}`, {
    data: { name: 'Almacén Central' },
  })
  expect(renamed.status()).toBe(200)
  await page.goto(`/c/${company.slug}/history`)
  await page.getByRole('button', { name: 'Resumen de Ana Prado' }).first().click()

  await page
    .getByRole('dialog', { name: 'Resumen de Ana Prado' })
    .getByRole('link', { name: 'Ver en Equipo' })
    .click()

  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/team\\?.*member=${ana.userId}`))
  await expect(recordOf(page, 'Ana Prado')).toContainText(ana.email)
})
