import { expect, type Locator, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

// Seed (packages/db/seed): linked@example.com is in three companies, so signing in leads to the picker.
const IN_THREE = 'linked@example.com'
const NOT_FOUND = { level: 1, name: 'Página no encontrada' } as const

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  if (!found) throw new Error('the element has no box')

  return found
}

const logoOf = (page: Page) => page.getByRole('main').getByText('worKampo', { exact: true })
// The Card of the card screen: T3 gives it `data-slot="card"`.
const cardOf = (page: Page) => page.locator('[data-slot="card"]')
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const accountOf = (page: Page, email: string) =>
  page.getByRole('button', { name: new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })

// Luminance contrast of two `rgb(r, g, b)` strings (WCAG 1.4.11).
function contrast(a: string, b: string) {
  const luminance = (color: string) => {
    const channels = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    expect(
      channels,
      `"${color}" is not an rgb() colour: the contrast check reads rgb only`,
    ).toHaveLength(3)
    const [r = 0, g = 0, bl = 0] = channels.map((c) => {
      const v = c / 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })

    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)

  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05)
}

test('@id:access-280-1 without a session the language goes under the card, with the logo above it and no header', async ({
  page,
}) => {
  await page.goto('/login')

  const logo = await box(logoOf(page))
  const heading = await box(title(page))
  const language = await box(page.getByRole('combobox', { name: 'Idioma' }))
  const card = await box(cardOf(page))
  expect(logo.y + logo.height).toBeLessThanOrEqual(card.y)
  expect(heading.y).toBeGreaterThanOrEqual(card.y)
  expect(language.y).toBeGreaterThanOrEqual(card.y + card.height)
  await expect(cardOf(page).getByRole('combobox')).toHaveCount(0)
  // The block fits, so it is centred: the logo's top and the slot's bottom are as far from the edges.
  const { height } = page.viewportSize() ?? { height: 720 }
  const slotBottom = await page.evaluate(
    () => document.querySelector('main')?.lastElementChild?.getBoundingClientRect().bottom ?? 0,
  )
  expect(Math.abs(logo.y - (height - slotBottom))).toBeLessThanOrEqual(4)
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('combobox', { name: 'Idioma' })).toBeVisible()
  // One column: the logo, the card and the language share the page's vertical axis.
  const { width } = page.viewportSize() ?? { width: 1280 }
  for (const part of [logo, language])
    expect(Math.abs(part.x + part.width / 2 - width / 2)).toBeLessThanOrEqual(2)
  // The first field keeps the initial focus.
  await expect(page.getByRole('textbox')).toBeFocused()
})

// Not an example: the Context rule of fields that alternate with their container (ticket 280).
test('a field alternates with its container: grey on the white card, with a border of 3:1', async ({
  page,
}) => {
  await page.goto('/login')

  const colours = await page.getByRole('textbox').evaluate((input) => {
    let surface: Element | null = input.parentElement
    while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)')
      surface = surface.parentElement
    const field = getComputedStyle(input)

    return {
      surface: surface ? getComputedStyle(surface).backgroundColor : '',
      background: field.backgroundColor,
      border: field.borderTopColor,
      width: field.borderTopWidth,
    }
  })

  expect(colours.background).not.toBe(colours.surface)
  expect(colours.width).toBe('1px')
  expect(contrast(colours.border, colours.surface)).toBeGreaterThanOrEqual(3)
})

test('@id:companies-280-1 with a session my account goes under the card and opens the user menu upwards', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)

  const account = accountOf(page, IN_THREE)
  await expect(account).toBeVisible()
  await expect(account).toHaveAttribute('aria-haspopup', 'menu')
  await expect(page.getByText(/Has entrado como/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0)
  await expect(page.getByRole('banner')).toHaveCount(0)
  const create = await box(page.getByRole('link', { name: 'Crear una empresa nueva' }))
  const pill = await box(account)
  expect(pill.y).toBeGreaterThan(create.y + create.height)

  await account.click()

  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('group', { name: 'Idioma' })).toBeVisible()
  await expect(menu.getByRole('group', { name: 'Tema' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Mi cuenta/ })).toHaveCount(0)
  const opened = await box(menu)
  expect(opened.y + opened.height).toBeLessThanOrEqual(pill.y + 1)
})

test('@id:companies-280-1 a very long email is cut to the width of the card, whole in a tooltip and in the menu', async ({
  page,
}) => {
  const email = `ana@${'a'.repeat(50)}.${'b'.repeat(50)}.example.com`
  await signInWithCode(page, email)
  await expect(page).toHaveURL(/\/companies/)

  const account = accountOf(page, email)
  const pill = await box(account)
  // The card is 384 px at most.
  expect(pill.width).toBeLessThanOrEqual(384)
  await account.hover()
  await expect(page.getByRole('tooltip')).toHaveText(email)

  await account.click()
  await expect(page.getByRole('menu').getByText(email)).toBeVisible()
})

test('@id:companies-280-2 signing out from the picker leads to the sign-in page', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)

  await accountOf(page, IN_THREE).click()
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeVisible()
})

test('@id:companies-280-3 a system page shows its icon beside the title and nothing under the card, with or without a session', async ({
  page,
}) => {
  for (const signedIn of [false, true]) {
    if (signedIn) await signInWithCode(page, IN_THREE)
    await page.goto('/no-existe')

    const heading = title(page)
    await expect(page.getByRole('heading', NOT_FOUND)).toBeVisible()
    const text = await box(heading)
    const icons = await page.getByRole('main').locator('svg[aria-hidden="true"]').all()
    const beside = []
    for (const icon of icons) {
      const found = await box(icon)
      if (
        found.x + found.width <= text.x + 1 &&
        Math.abs(found.y + found.height / 2 - (text.y + text.height / 2)) <= 24
      )
        beside.push(found)
    }
    expect(beside).toHaveLength(1)
    await expect(page.getByRole('combobox')).toHaveCount(0)
    await expect(page.getByRole('button', { name: new RegExp(IN_THREE) })).toHaveCount(0)
    await expect(page.getByRole('banner')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Ir al inicio' })).toBeVisible()
  }
})

test.describe('with a window of little height', () => {
  test.use({ viewport: { width: 1280, height: 420 } })

  test('@id:companies-280-4 a card that does not fit starts at the top and the page scrolls to my account', async ({
    page,
  }) => {
    const email = newEmail()
    await signInWithCode(page, email)
    await expect(page).toHaveURL(/\/companies\/new$/)

    const logo = logoOf(page)
    await expect(logo).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight),
    ).toBe(true)
    const account = accountOf(page, email)
    await expect(account).not.toBeInViewport()

    await page.mouse.wheel(0, 2000)

    await expect(account).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  })
})
