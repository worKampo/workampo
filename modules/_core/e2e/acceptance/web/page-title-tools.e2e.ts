import { type APIRequestContext, expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

// Ticket #359: the link icon (and the «?», which stays off until PRD #15) by the title of every page.
// E4, E5, E6, E8, E9 and E11 are about a test page, the help on or the check of the articles: they are
// proved by the component and app tests next to the code, not by a journey, because no real page has
// tabs and the «?» is off (HELP_PUBLISHED).
test.use({ locale: 'es-ES' })

const COPY = 'Copiar enlace'
const HELP = /Ayuda sobre esta página/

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
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido a Acme' })).toBeVisible()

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

  test('@id:companies-359-2 when the browser does not let it write, the notice is an error with the URL', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      // What a browser with no permission does: the write is rejected.
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
        configurable: true,
      })
    })
    await openHome(page)

    await page.getByRole('heading', { level: 1 }).hover()
    await page.getByRole('button', { name: COPY }).click()

    const notice = page.getByRole('alert').filter({ hasText: 'No se ha podido copiar' })
    await expect(notice).toContainText(`Selecciónalo y cópialo a mano: ${page.url()}`)
    await expect(page.getByText('Enlace copiado')).toHaveCount(0)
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

test('@id:companies-359-7 while the help is not published no page has the «?»', async ({
  page,
}) => {
  await openHome(page)
  await expect(page.getByRole('button', { name: COPY })).toHaveCount(1)
  await expect(page.getByRole('link', { name: HELP })).toHaveCount(0)

  await page.goto('/companies')

  await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
  await expect(page.getByRole('link', { name: HELP })).toHaveCount(0)
  await page.goto('/companies/new')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: HELP })).toHaveCount(0)
})

test('@id:companies-359-10 a page that does not exist inside my company has no link icon nor «?»', async ({
  page,
}) => {
  const slug = await openHome(page)

  await page.goto(`/c/${slug}/no-existe`)

  await expect(
    page.getByRole('heading', { level: 1, name: 'No encontramos esta página' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: COPY })).toHaveCount(0)
  await expect(page.getByRole('link', { name: HELP })).toHaveCount(0)
})
