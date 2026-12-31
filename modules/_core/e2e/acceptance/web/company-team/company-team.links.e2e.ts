import { expect, test } from '@playwright/test'
import { openRecord, openStructure } from '../structure/structure.page.test-support'
import { isStaging } from '../structure.test-support'
import { addPerson, LOCAL_ONLY, northwindTree, recordOf } from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #410: the way into Empresa › Equipo from the accesses of a unit.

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
