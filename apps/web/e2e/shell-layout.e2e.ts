import { expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../e2e/support/acceptance-support'

// How the company shell lays out in a real browser: what jsdom cannot compute (boxes, styles, media
// queries). Not an acceptance scenario: it cites no @id.

test.use({ locale: 'es-ES' })

// The menu's memory is per company and person (`workampo:menu:app:<slug>:<id>`).
const menuKey = (slug: string, id: string) => `workampo:menu:app:${slug}:${id}`

// A new account that owns one company and is inside it, on its home.
async function openOwnCompany(page: Page, { folded = false } = {}) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-shell-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Northwind Logistics', slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  if (folded) {
    const me = await page.request.get('/api/me')
    const { id } = (await me.json()) as { id: string }
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key as string, value as string),
      [menuKey(slug, id), JSON.stringify({ collapsed: true, open: {} })],
    )
  }
  await page.goto(`/c/${slug}`)
  await expect(
    page.getByRole('heading', { name: 'Bienvenido a Northwind Logistics' }),
  ).toBeVisible()
}

// The company's row in the sidebar: with one company, its name in a block and not a button.
const companyRow = (page: Page) =>
  page
    .getByRole('complementary')
    .getByText('Northwind Logistics', { exact: true })
    .locator('xpath=ancestor::div[1]')

// The colour an element shows: its own background or, if transparent, the nearest painted ancestor's.
const paintedBackground = (element: Element) => {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor
    if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color
  }
  return getComputedStyle(document.documentElement).backgroundColor
}

test('on a short window the company and the user stay in view and the middle scrolls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 320 })
  await openOwnCompany(page)
  const sidebar = page.getByRole('complementary')

  const company = await companyRow(page).boundingBox()
  const user = await sidebar.getByRole('button', { name: /E2E/ }).boundingBox()

  expect(company?.y).toBeLessThan(24)
  expect(user && user.y + user.height).toBeLessThanOrEqual(320)
  // The navigation holds the top row and the list: only the list inside it scrolls.
  const scrolls = await sidebar.getByRole('navigation').evaluate((nav) => {
    const lists = [...nav.querySelectorAll('*')].filter(
      (node) => getComputedStyle(node).overflowY === 'auto',
    )
    const top = nav.querySelector('a, button')
    return lists.length > 0 && !lists.some((list) => top && list.contains(top))
  })
  expect(scrolls).toBe(true)
})

test('the viewport covers the safe areas', async ({ page }) => {
  await page.goto('/login')

  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    /viewport-fit=cover/,
  )
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`in ${colorScheme} the page and the sidebar share one background`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await openOwnCompany(page)

    const main = await page.getByRole('main').evaluate(paintedBackground)
    const sidebar = await page.getByRole('complementary').evaluate(paintedBackground)

    expect(main).toBe(sidebar)
  })
}

test('the current item is marked by its weight, text colour and aria-current, with no background nor shadow', async ({
  page,
}) => {
  await openOwnCompany(page)

  const home = page.getByRole('navigation').getByRole('link', { name: 'Inicio' })

  await expect(home).toHaveAttribute('aria-current', 'page')
  await expect(home).toHaveCSS('font-weight', '600')
  await expect(home).toHaveCSS('box-shadow', 'none')
  await expect(home).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const text = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('span'))
    probe.style.color = 'var(--text)'
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  })
  await expect(home).toHaveCSS('color', text)
})

test('with reduced motion the rail floats with no transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openOwnCompany(page, { folded: true })

  await page.getByRole('navigation').hover()
  const pin = page.getByRole('button', { name: 'Fijar menú lateral' })
  await expect(pin).toBeVisible()

  // Whatever element carries the floating panel, from the button up to the aside, moves no time.
  const durations = await pin.evaluate((button) => {
    const aside = button.closest('aside')
    const found: string[] = []
    for (let node: Element | null = button; node; node = node.parentElement) {
      found.push(getComputedStyle(node).transitionDuration)
      if (node === aside) break
    }
    return found.flatMap((duration) => duration.split(',').map((part) => part.trim()))
  })
  expect(durations.filter((duration) => duration !== '0s')).toEqual([])
})

test.describe('on a desktop-wide touch screen', () => {
  test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true })

  test('«Desplegar menú lateral» sits under the company, floats the rail and a chosen item folds it', async ({
    page,
  }) => {
    await openOwnCompany(page, { folded: true })
    expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true)

    const expand = page.getByRole('button', { name: 'Desplegar menú lateral' })
    await expect(expand).toBeVisible()
    const company = await companyRow(page).boundingBox()
    const button = await expand.boundingBox()
    expect(company && button && button.y >= company.y + company.height).toBe(true)
    await expand.tap()

    const pin = page.getByRole('button', { name: 'Fijar menú lateral' })
    await expect(pin).toBeVisible()
    await page.getByRole('navigation').getByRole('link', { name: 'Inicio' }).tap()
    await expect(pin).toBeHidden()
  })
})
