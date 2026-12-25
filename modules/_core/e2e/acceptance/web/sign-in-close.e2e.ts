import { expect, test } from '@playwright/test'
import { newEmail, requestCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('@id:access-435-1 the X of the sign-in card goes back to the landing, and the code screen has none', async ({
  page,
}) => {
  await page.goto('/login')

  await page.getByRole('link', { name: 'Cerrar', exact: true }).click()

  await expect(page).toHaveURL((url) => url.pathname === '/')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Tu ganado al día, sin papeles sueltos',
      exact: true,
    }),
  ).toBeVisible()

  await requestCode(page, newEmail())
  await expect(page.getByRole('link', { name: 'Cerrar', exact: true })).toHaveCount(0)
})
