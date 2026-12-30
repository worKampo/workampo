import { expect, type Page, test } from '@playwright/test'

// Ticket #672: the legal texts at /legal. The suite's build shows the drafts, as staging's.
test.use({ locale: 'es-ES' })

const TEXTS = [
  'Política de privacidad',
  'Términos de uso',
  'Política de cookies',
  'Aviso legal',
  'Encargo del tratamiento',
  'Subencargados',
]

const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })

test('@id:public-site-672-1 a legal text has the list of the six, its state and its sections', async ({
  page,
}) => {
  const response = await page.goto('/legal/terms')

  expect(response?.status()).toBe(200)
  await expect(title(page, 'Términos de uso')).toBeVisible()
  const list = page.getByRole('navigation', { name: 'Textos legales' })
  await expect(list.getByRole('link')).toHaveText(TEXTS)
  await expect(list.locator('[aria-current="page"]')).toHaveText('Términos de uso')
  const main = page.locator('main')
  await expect(main.getByText('En vigor', { exact: true })).toBeVisible()
  await expect(main.getByText(/^Actualizado el \d/)).toBeVisible()
  await expect(main.getByText(/^Versión \d{4}-\d{2}$/)).toBeVisible()
  await expect(main.locator('a[href^="mailto:"]')).toBeVisible()

  const sections = page.getByRole('navigation', { name: 'En este documento' }).getByRole('link')
  expect(await sections.count()).toBeGreaterThan(1)
  for (const link of await sections.all()) {
    const target = await link.getAttribute('href')
    await expect(page.locator(`h2${target}`)).toHaveText((await link.textContent()) ?? '')
  }
})

test('@id:public-site-672-2 on a phone the select changes of text and keeps the language', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ca/legal/terms/')
  await expect(page.getByRole('navigation', { name: 'Textos legals' })).toBeHidden()
  const select = page.getByRole('combobox', { name: 'Text legal' })
  await expect(select).toHaveValue('terms')

  await select.selectOption('Política de privacitat')

  await expect(page).toHaveURL('/ca/legal/privacy/')
  await expect(title(page, 'Política de privacitat')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca')

  // Back on the first text, the select says the one being read.
  await page.goBack()
  await expect(title(page, 'Termes d’ús')).toBeVisible()
  await expect(select).toHaveValue('terms')
})

test('@id:public-site-672-3 the icon of a section copies the address of the page with that section', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/es/legal/terms/')
  const section = page.locator('.titled').filter({ hasText: 'Uso aceptable' })

  await section.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(section.getByRole('status')).toHaveText('Enlace copiado')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toBe(new URL('/es/legal/terms/#acceptable-use', page.url()).href)
  await page.goto(copied)
  await expect(page.getByRole('heading', { name: 'Uso aceptable' })).toBeInViewport()
})

test('only the texts accepted at sign-in say that a change is accepted again', async ({ page }) => {
  const again =
    /^Versiones anteriores: [^.]+\. Cuando cambia algo importante, .+ de nuevo al entrar\.$/
  const alone = /^Versiones anteriores: [^.]+\.$/
  for (const [text, line] of [
    ['terms', again],
    ['privacy', again],
    ['cookies', alone],
    ['notice', alone],
    ['dpa', alone],
    ['subprocessors', alone],
  ] as const) {
    await page.goto(`/es/legal/${text}/`)
    await expect(page.getByText(/^Versiones anteriores: /), text).toHaveText(line)
  }
})

test('the footer of the landing, the help and a legal text leads to the six, in its language', async ({
  page,
}) => {
  for (const path of ['/es/', '/es/docs/', '/es/legal/terms/']) {
    await page.goto(path)
    const links = page.locator('footer a[href*="/legal/"]')
    expect(
      await links.evaluateAll((all) => all.map((link) => link.getAttribute('href'))),
      path,
    ).toEqual(
      ['dpa', 'subprocessors', 'notice', 'privacy', 'terms', 'cookies'].map(
        (text) => `/es/legal/${text}/`,
      ),
    )
  }
  await expect(page.locator('footer a[aria-current="page"]')).toHaveText('Términos')
})

test('the terms open from the sign-in footer in another tab, and the email typed stays', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByRole('textbox').fill('ana@example.com')

  const opened = page.waitForEvent('popup')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Términos' }).click()

  await expect(title(await opened, 'Términos de uso')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveValue('ana@example.com')
})
