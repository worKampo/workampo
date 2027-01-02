import { expect, test } from '@playwright/test'
import { newEmail } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('@id:access-335-2 the backoffice gives no code outside the team, with the same words with or without an account', async ({
  page,
}) => {
  const words: (string | null)[] = []
  for (const email of ['linked@example.com', newEmail()]) {
    await page.goto('/login')
    await page.getByRole('textbox').fill(email)
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Sin acceso al backoffice' })).toBeVisible()
    words.push(await page.getByRole('main').textContent())
  }

  expect(words[0]).toBe(words[1])
  await page.getByRole('button', { name: 'Usar otro email' }).click()
  await expect(page.getByRole('textbox')).toBeVisible()
})
