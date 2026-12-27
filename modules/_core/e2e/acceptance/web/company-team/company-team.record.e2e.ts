import { expect, test } from '@playwright/test'
import { insertRemoval } from '../company-history/company-history.removal.test-support'
import { leaveCompany } from '../company-history/company-history.test-support'
import { isStaging } from '../structure.test-support'
import {
  accessCell,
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

// Ticket #410: the record of a person in Empresa › Equipo.

test('@id:companies-410-4 pressing anywhere in the row opens the record, with the email and when they joined, and nothing to edit', async ({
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
  await openTeam(page, company.slug)

  // A cell with nothing of its own to press.
  await accessCell(personRow(page, 'Ana Prado'), 'Administrador').click()

  const record = recordOf(page, 'Ana Prado')
  await expect(record).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`member=${ana.userId}`))
  await expect(record).toContainText(ana.email)
  await expect(record.getByText('Se unió')).toBeVisible()
  await expect(record.locator('time').first()).toHaveAttribute('datetime', /^2026-12-20/)
  for (const role of ['textbox', 'combobox', 'radio', 'switch'] as const)
    await expect(record.getByRole(role)).toHaveCount(0)
  await expect(
    record.getByRole('button', { name: /editar|cambiar|guardar|subir|foto|idioma/i }),
  ).toHaveCount(0)
})

test('@id:companies-410-5 the record of the owner shows their access read-only and says where the ownership is passed on', async ({
  page,
}) => {
  const { company } = await northwindTree(page)
  await openTeam(page, company.slug)

  const record = await openPerson(page, 'Ana')
  await record.getByRole('tab', { name: 'Accesos (1)' }).click()

  await expect(record).toContainText('Toda la empresa')
  await expect(record).toContainText('Propietario')
  await expect(record).toContainText('La propiedad se pasa a otra persona desde Empresa › Ajustes')
  await expect(record.getByRole('combobox')).toHaveCount(0)
  await expect(record.getByRole('button', { name: /quitar|cambiar|dar acceso/i })).toHaveCount(0)
})

test('@id:companies-410-7 «Ver todo», in the tab «Historial», opens the history filtered by the person, and the filter can be removed', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const aisha = await addPerson(company, {
    name: 'Aisha Bello',
    role: 'viewer',
    unitId: tree.finanzas,
  })
  const { id: actorId } = (await (await page.request.get('/api/me')).json()) as { id: string }
  await insertRemoval(company, {
    action: 'core.members.role_assigned',
    actorId,
    userId: aisha.userId,
    direct: [{ id: tree.finanzas, name: 'Finanzas' }],
    above: [],
  })
  await openTeam(page, company.slug)
  const record = await openPerson(page, 'Aisha Bello')

  await record.getByRole('tab', { name: 'Historial' }).click()
  await expect(record.getByRole('list', { name: 'Últimos cambios' })).toContainText('Aisha Bello')
  await record.getByRole('link', { name: 'Ver todo el historial de esta persona' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Historial' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/history\\?.*${aisha.userId}`))
  await expect(people(page)).toHaveCount(1)
  await expect(people(page)).toContainText('Aisha Bello')
  await page.getByRole('button', { name: 'Quitar filtros' }).first().click()
  await expect(people(page).filter({ hasText: 'Sede Sur' })).not.toHaveCount(0)
  await expect(page).not.toHaveURL(new RegExp(aisha.userId))
})

test('@id:companies-410-8 when the person of the open record is removed by someone else, the record closes and the list loses them', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const aisha = await addPerson(company, {
    name: 'Aisha Bello',
    role: 'viewer',
    unitId: tree.finanzas,
  })
  await openTeam(page, company.slug)
  const record = await openPerson(page, 'Aisha Bello')

  await leaveCompany(company, aisha.userId)

  // Coming back to the tab is what asks for the data again; it is repeated while they are still fresh.
  await expect(async () => {
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
    })
    await expect(record).toBeHidden({ timeout: 2_000 })
  }).toPass({ timeout: 60_000 })
  await expect(personRow(page, 'Aisha Bello')).toHaveCount(0)
  await expect(personRow(page, 'Ana')).toBeVisible()
  await expect(page).not.toHaveURL(/member=/)
})
