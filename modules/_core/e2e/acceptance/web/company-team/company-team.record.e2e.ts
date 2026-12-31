import { expect, test } from '@playwright/test'
import { insertRemoval } from '../company-history/company-history.removal.test-support'
import { isStaging } from '../structure.test-support'
import {
  addPerson,
  LOCAL_ONLY,
  northwindTree,
  openPerson,
  openTeam,
  people,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #410: the record of a person in Empresa › Equipo.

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
