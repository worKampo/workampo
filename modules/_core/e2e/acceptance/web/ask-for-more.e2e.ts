import { expect, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

// The companies one person may own when nobody has changed it (modules/_core/module.limits.ts).
const MAX_OWNED = 3

test('@id:companies-829-5 whoever owns as many companies as allowed asks for more in place, once', async ({
  page,
}) => {
  await signInWithCode(page, newEmail())
  for (let index = 0; index < MAX_OWNED; index++) {
    const slug = `e2e-more-${crypto.randomUUID().slice(0, 8)}`
    const created = await page.request.post('/api/companies', {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: { name: `E2E ${slug}`, slug, defaultLanguage: 'es', userName: 'E2E' },
    })
    expect(created.status()).toBe(201)
  }

  await page.goto('/companies/new')
  await page.getByRole('button', { name: 'Pedir más' }).click()
  await page.getByLabel('¿Cuántas empresas necesitas en total?').fill('6')
  await page.getByLabel('¿Para qué? (opcional)').fill('Llevo las de mis clientes')
  await page.getByRole('button', { name: 'Enviar petición' }).click()

  await expect(page.getByText('Petición enviada')).toBeVisible()
  await expect(page.getByText('Ya pediste más hoy.')).toBeVisible()
  // Another day, or in another tab, it still waits and cannot be asked twice.
  await page.reload()
  await expect(page.getByText('Ya pediste más hoy.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pedir más' })).toHaveCount(0)
})
