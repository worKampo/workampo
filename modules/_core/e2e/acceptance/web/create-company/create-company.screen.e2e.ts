import { expect, type Locator, type Page, test } from '@playwright/test'
import {
  AVAILABLE,
  createButton,
  fillCompany,
  nameField,
  openForm,
  random,
  slugField,
} from './create-company.test-support'

test.use({ locale: 'es-ES' })

test('@id:companies-166-1 without a company I see what a company is above the form', async ({
  page,
}) => {
  await openForm(page)

  const intro = page.getByText(/^Una empresa es el espacio de tu equipo en worKampo/)
  await expect(intro).toBeVisible()
  await expect(intro).toContainText('Serás su propietario')
  expect(await isAbove(intro, page.locator('form'))).toBe(true)
})

test('@id:companies-328-1 the URL field has no prefix in front of it', async ({ page }) => {
  await openForm(page)

  await expect(page.getByText('…/c/')).toHaveCount(0)
  // No group around the input: only its label comes before it, and its parent has no box of its own.
  const shape = await slugField(page).evaluate((el) => {
    const previous = el.previousElementSibling
    const parent = el.parentElement
    const parentStyle = parent ? getComputedStyle(parent) : null
    return {
      previous: previous?.tagName === 'LABEL' ? previous.textContent?.trim() : null,
      hiddenBefore: [...(parent?.children ?? [])]
        .slice(0, [...(parent?.children ?? [])].indexOf(el))
        .some(
          (sibling) => sibling.matches('[aria-hidden]') || sibling.querySelector('[aria-hidden]'),
        ),
      parentBorder: parentStyle ? Number.parseFloat(parentStyle.borderTopWidth) : null,
    }
  })
  expect(shape.previous).toBe('URL de la empresa')
  expect(shape.hiddenBefore).toBe(false)
  expect(shape.parentBorder).toBe(0)
  await slugField(page).fill('northwind')
  await expect(slugField(page)).toHaveValue('northwind')
})

test('@id:companies-328-2 below the field I see the full address, with the slug in bold, while I type', async ({
  page,
}) => {
  await openForm(page)
  const address = (slug: string) => addressLine(page, slug)

  await slugField(page).fill('northwind')

  await expect(address('northwind')).toBeVisible()
  await expectBold(address('northwind').locator('strong, b'), 'northwind')
  expect(await isAbove(slugField(page), address('northwind'))).toBe(true)
  // Text, not a link.
  await expect(page.getByRole('link', { name: /\/c\/northwind/ })).toHaveCount(0)

  await slugField(page).fill('northwind-sur')

  await expect(address('northwind-sur')).toBeVisible()
  await expectBold(address('northwind-sur').locator('strong, b'), 'northwind-sur')
  await expect(address('northwind')).toHaveCount(0)
})

test('@id:companies-328-3 the help and the positive status stay as before', async ({ page }) => {
  await openForm(page)

  await nameField(page).fill(`E2E Ayuda ${random()}`)

  await expect(
    page.getByText('Minúsculas, números y guiones; algunos nombres están reservados.'),
  ).toBeVisible()
  const available = page.getByText(AVAILABLE)
  await expect(available).toBeVisible()
  expect(await colourOf(available)).toBe(await tokenColour(page, '--pos'))
})

test('@id:companies-328-4 the default language is chosen with the shared segmented selector', async ({
  page,
}) => {
  await openForm(page)
  await fillCompany(page, { name: `E2E Catalán ${random()}` })

  const group = page.getByRole('radiogroup')
  await expect(group).toBeVisible()
  await expect(group.getByRole('radio')).toHaveCount(3)
  for (const [lang, name] of [
    ['en', 'English'],
    ['es', 'Español'],
    ['ca', 'Català'],
  ] as const) {
    const option = group.getByRole('radio', { name })
    await expect(option).toHaveCount(1)
    await expect(option.locator('xpath=ancestor-or-self::*[@lang][1]')).toHaveAttribute(
      'lang',
      lang,
    )
  }
  await expect(group.getByRole('radio', { name: 'Español' })).toBeChecked()
  await expect(page.locator('select')).toHaveCount(0)

  await group.getByRole('radio', { name: 'Català' }).check()
  const [sent] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith('/api/companies') && r.method() === 'POST'),
    createButton(page).click(),
  ])

  expect(sent.postDataJSON()).toMatchObject({ defaultLanguage: 'ca' })
  await expect(page).toHaveURL(/\/c\/e2e-catalan-/)
})

test('@id:companies-166-3 a free URL shows "Disponible" in the positive colour', async ({
  page,
}) => {
  await openForm(page)

  await nameField(page).fill(`E2E Verde ${random()}`)

  const available = page.getByText(AVAILABLE)
  await expect(available).toBeVisible()
  expect(await colourOf(available)).toBe(await tokenColour(page, '--pos'))
})

test('@id:companies-166-4 while creating, the button keeps focus and says "Creando…"', async ({
  page,
}) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/companies', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    await held
    return route.continue()
  })
  await openForm(page)
  await fillCompany(page, { name: `E2E Creando ${random()}` })
  await expect(page.getByText(AVAILABLE)).toBeVisible()

  await createButton(page).click()

  const busy = page.getByRole('button', { name: 'Creando…' })
  await expect(busy).toBeFocused()
  await expect(busy).toHaveAttribute('aria-busy', 'true')
  release()
  await expect(page).toHaveURL(/\/c\/e2e-creando-/)
})

test('@id:companies-166-5 a server rejection shows in a negative banner above the form', async ({
  page,
}) => {
  await page.route('**/api/companies', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 500,
          contentType: 'application/problem+json',
          body: JSON.stringify({ type: 'about:blank', status: 500, code: 'internal' }),
        })
      : route.fallback(),
  )
  await openForm(page)
  await fillCompany(page, { name: `E2E Rechazo ${random()}` })
  await expect(page.getByText(AVAILABLE)).toBeVisible()

  await createButton(page).click()

  const banner = page.locator('form > [role="alert"]:first-child')
  await expect(banner).toBeVisible()
  await expect(banner).toBeFocused()
  await expect(page).toHaveURL(/\/companies\/new$/)
})

// The address the app shows has no scheme and no trailing slash: the host of the app's public URL, `/c/`, the slug.
// The suite starts the Worker with PUBLIC_BASE_URL equal to the project's baseURL.
function addressLine(page: Page, slug: string) {
  const { baseURL } = test.info().project.use
  const host = new URL(baseURL ?? 'https://localhost').host
  return page.getByText(new RegExp(`^${escapeRegExp(host)}/c/${escapeRegExp(slug)}$`))
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The slug is emphasised: a strong or b element whose text is the slug, with a heavy weight.
async function expectBold(emphasis: Locator, slug: string) {
  await expect(emphasis).toHaveText(slug)
  const weight = await emphasis.evaluate((el) => Number(getComputedStyle(el).fontWeight))
  expect(weight).toBeGreaterThanOrEqual(600)
}

// `a` ends above where `b` starts on the page.
async function isAbove(a: Locator, b: Locator) {
  const [boxA, boxB] = await Promise.all([a.boundingBox(), b.boundingBox()])
  return !!boxA && !!boxB && boxA.y + boxA.height <= boxB.y + 1
}

const colourOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).color)

// The computed colour of a design token, read from a probe so both sides use the same format.
function tokenColour(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${name})`
    document.body.appendChild(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  }, token)
}
