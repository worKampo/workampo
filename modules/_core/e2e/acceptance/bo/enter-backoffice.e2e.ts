import { expect, test } from '@playwright/test'
import { expectSignedOut, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('@id:access-335-1 someone of the team enters the backoffice with the code, sees Inicio and signs out', async ({
  page,
}) => {
  await signInWithCode(page, 'bo.admin@example.com')

  await expect(page).toHaveURL(/\/home$/)
  await expect(page.getByRole('heading', { level: 1, name: /Hola, Ana/ })).toBeVisible()
  await expect(page.getByText(/^Administrador del equipo de/)).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link')).toHaveText([
    'Inicio',
  ])
  // Its own cookie, never the app's.
  expect((await page.context().cookies()).map((cookie) => cookie.name)).toEqual([
    '__Host-bo-session',
  ])

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: /Hola, Ana/ })).toBeVisible()

  await page.getByRole('button', { name: /Ana Admin/ }).click()
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expectSignedOut(page)
})
