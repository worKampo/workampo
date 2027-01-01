import { type APIRequestContext, expect, type Page, test } from '@playwright/test'
import { expectHome, newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'
import { openStructure } from './structure/structure.page.test-support'
import { ownNorthwind } from './structure.test-support'

// Ticket #359: the link icon and the «?» by the title of every page. The «?» came with the help (#438).
// E4 (tabs) is in company-roles.e2e.ts, the first page with them. E7 (no «?» with the help off) is proved by the
// component tests next to the code: the real app no longer shows it.
test.use({ locale: 'es-ES' })

const COPY = 'Copiar enlace'
const HELP = /Ayuda sobre esta página/
const PANEL_HELP = /Ayuda sobre este panel/

const random = () => crypto.randomUUID().slice(0, 8)

async function createCompany(
  api: APIRequestContext,
  { name, slug }: { name: string; slug: string },
) {
  const response = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(response.status()).toBe(201)
}

// A signed-in person with a company, standing on its Inicio.
async function openHome(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-acme-${random()}`
  await createCompany(page.request, { name: 'Acme', slug })
  await page.goto(`/c/${slug}`)
  await expectHome(page, 'Acme')

  return slug
}

test.describe('with a mouse', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

  test('@id:companies-359-1 hovering the title of Inicio and pressing the link icon copies the page URL', async ({
    page,
  }) => {
    const slug = await openHome(page)
    const icon = page.getByRole('button', { name: COPY })
    // The fade lives on the button's wrapper, so the press transition stays on the button.
    const fade = icon.locator('xpath=..')
    // Hidden until the pointer is on the title row.
    await expect(fade).toHaveCSS('opacity', '0')

    await page.getByRole('heading', { level: 1 }).hover()
    await expect(fade).toHaveCSS('opacity', '1')
    await icon.click()

    await expect(page.getByText('Enlace copiado')).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toBe(page.url())
    expect(new URL(copied).pathname).toMatch(new RegExp(`^/c/${slug}/?$`))
  })

  test('@id:companies-359-1 the link icon is there with the keyboard, and the picker has it too', async ({
    page,
  }) => {
    await openHome(page)
    const icon = page.getByRole('button', { name: COPY })

    await icon.focus()

    await expect(icon.locator('xpath=..')).toHaveCSS('opacity', '1')
    await page.goto('/companies')
    await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
    await expect(page.getByRole('button', { name: COPY })).toHaveCount(1)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })

  test('@id:companies-359-3 the link icon is by the title with no hover', async ({ page }) => {
    await openHome(page)

    const icon = page.getByRole('button', { name: COPY })

    await expect(icon).toBeVisible()
    await expect(icon.locator('xpath=..')).toHaveCSS('opacity', '1')
  })
})

test('@id:companies-359-6 the «?» of Inicio leads to /docs/home with no slug, and the picker to /docs/companies', async ({
  page,
}) => {
  await openHome(page)
  const help = page.getByRole('link', { name: HELP })
  await expect(help).toHaveAttribute('href', '/docs/home?lang=es')

  await page.goto('/companies')

  await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
  await expect(help).toHaveAttribute('href', '/docs/companies?lang=es')
})

// The real pages that name their own key: Estructura and Historial, and the section of their drawers.
test('@id:companies-359-11 a page that declares its help key links its «?» there', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page, { empty: true })
  await openStructure(page, company.slug)
  await expect(page.getByRole('link', { name: HELP })).toHaveAttribute(
    'href',
    '/docs/structure?lang=es',
  )

  await page.getByRole('button', { name: 'Añadir unidad' }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: PANEL_HELP })).toHaveAttribute(
    'href',
    '/docs/structure?lang=es#new',
  )

  await page.goto(`/c/${company.slug}/history`)
  await expect(page.getByRole('heading', { level: 1, name: 'Historial' })).toBeVisible()
  await expect(page.getByRole('link', { name: HELP })).toHaveAttribute(
    'href',
    '/docs/history?lang=es',
  )
})
