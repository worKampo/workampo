import { expect, type Locator, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

// Seed (packages/db/seed): linked@example.com is in three companies, so signing in leads to the picker.
const IN_THREE = 'linked@example.com'
const NOT_FOUND = { level: 1, name: 'Página no encontrada' } as const

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  if (!found) throw new Error('the element has no box')

  return found
}

const logoOf = (page: Page) => page.getByRole('banner').getByText('worKampo', { exact: true })
// The Card of the card screen carries `data-slot="card"`.
const cardOf = (page: Page) => page.locator('[data-slot="card"]')
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const bar = (page: Page) => page.getByRole('banner')
const footer = (page: Page) => page.getByRole('contentinfo')
// The avatar: the button of the top bar whose accessible name includes the email.
const avatarOf = (page: Page, email: string) =>
  bar(page).getByRole('button', { name: new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
const YEAR = new Date().getFullYear()
const NOTICE = `© ${YEAR} worKampo · Al continuar, aceptas los Términos y la Política de privacidad.`
const LINKS = `© ${YEAR} worKampo · Términos · Privacidad`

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

test('@id:access-280-1 without a session the logo is at the left of the top bar, the language at its right and the card in the centre', async ({
  page,
}) => {
  await page.goto('/login')
  await expect(title(page)).toBeVisible()

  const { width } = page.viewportSize() ?? { width: 1280 }
  const banner = await box(bar(page))
  const logo = await box(logoOf(page))
  const language = await box(bar(page).getByRole('radiogroup', { name: 'Idioma' }))
  const card = await box(cardOf(page))
  const foot = await box(footer(page))
  expect(logo.x).toBeLessThan(width / 2)
  expect(language.x + language.width).toBeGreaterThan(width / 2)
  expect(logo.y + logo.height).toBeLessThanOrEqual(banner.y + banner.height)
  expect(language.y + language.height).toBeLessThanOrEqual(banner.y + banner.height)
  expect(banner.y + banner.height).toBeLessThanOrEqual(card.y)
  await expect(page.getByRole('main').getByRole('radiogroup')).toHaveCount(0)
  // The card fits, so it is centred between the bar and the footer, and on the page's axis.
  const above = card.y - (banner.y + banner.height)
  const below = foot.y - (card.y + card.height)
  expect(Math.abs(above - below)).toBeLessThanOrEqual(24)
  expect(Math.abs(card.x + card.width / 2 - width / 2)).toBeLessThanOrEqual(2)
  // The first field keeps the initial focus; the tab order is the bar, the card, the footer.
  await expect(page.getByRole('textbox')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(bar(page).getByRole('radio', { name: 'Español', exact: true })).toBeFocused()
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

test('@id:companies-280-1 with a session the account button at the right of the top bar opens the user menu', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)
  await expect(page.getByRole('link', { name: 'Crear una empresa nueva' })).toBeVisible()

  const button = avatarOf(page, IN_THREE)
  await expect(button).toHaveAttribute('aria-haspopup', 'menu')
  await button.click()

  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByText(IN_THREE)).toBeVisible()
  await expect(menu.getByRole('group', { name: 'Idioma' })).toBeVisible()
  await expect(menu.getByRole('group', { name: 'Tema' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Mi cuenta/ })).toHaveCount(0)
})

test('@id:companies-313-3 the account button is 44 px high, says who signed in at the right of the bar and opens the menu downwards', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)
  await expect(page.getByRole('link', { name: 'Crear una empresa nueva' })).toBeVisible()

  const button = avatarOf(page, IN_THREE)
  await expect(button).toBeVisible()
  await expect(button).toHaveAttribute('aria-haspopup', 'menu')
  // The fake sign-in has no name: the email is the one visible line, beside the avatar.
  await expect(button.getByText(IN_THREE, { exact: true })).toBeVisible()
  await expect(page.getByText(/Has entrado como/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0)
  await expect(bar(page).getByRole('radiogroup')).toHaveCount(0)
  const { width } = page.viewportSize() ?? { width: 1280 }
  const banner = await box(bar(page))
  const placed = await box(button)
  expect(placed.x + placed.width).toBeGreaterThan(width / 2)
  expect(placed.x + placed.width).toBeLessThanOrEqual(width)
  expect(placed.height).toBe(44)
  expect(placed.width).toBeGreaterThan(44)
  expect(placed.y).toBeGreaterThanOrEqual(banner.y)
  expect(placed.y + placed.height).toBeLessThanOrEqual(banner.y + banner.height)

  await button.click()

  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByText(IN_THREE)).toBeVisible()
  const opened = await box(menu)
  expect(opened.y).toBeGreaterThanOrEqual(placed.y + placed.height - 1)
})

test.describe('on a phone', () => {
  test('@id:companies-313-3 the account button shows only the 44 px round avatar and keeps the email as its name', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await signInWithCode(page, IN_THREE)
    await expect(page).toHaveURL(/\/companies$/)
    await expect(page.getByRole('link', { name: 'Crear una empresa nueva' })).toBeVisible()

    const button = avatarOf(page, IN_THREE)
    await expect(button).toBeVisible()
    await expect(button).toHaveAccessibleName(new RegExp(IN_THREE))
    const placed = await box(button)
    expect(placed.width).toBe(44)
    expect(placed.height).toBe(44)
    expect(placed.x + placed.width).toBeLessThanOrEqual(375)
    // The text is for assistive technology only: it takes no room.
    const text = await box(button.getByText(IN_THREE, { exact: true }))
    expect(text.width).toBeLessThanOrEqual(1)
    expect(text.height).toBeLessThanOrEqual(1)
  })
})

test('@id:companies-313-3 a very long email is cut in the button, whole in its tooltip, and cut in the menu header', async ({
  page,
}) => {
  const email = `ana@${'a'.repeat(50)}.${'b'.repeat(50)}.example.com`
  await signInWithCode(page, email)
  await expect(page).toHaveURL(/\/companies/)
  const button = avatarOf(page, email)
  await expect(button).toBeVisible()

  // The bar does not grow with the email: the button does not push it wider than the window.
  const { width } = page.viewportSize() ?? { width: 1280 }
  const placed = await box(button)
  expect(placed.x + placed.width).toBeLessThanOrEqual(width)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  // The email is cut in the button: its text overflows its own box.
  const cut = await button
    .getByText(email, { exact: true })
    .evaluate((node) => node.scrollWidth > node.clientWidth)
  expect(cut).toBe(true)

  await button.hover()
  await expect(page.getByRole('tooltip')).toHaveText(email)

  await button.click()
  const header = page.getByRole('menu').getByText(email)
  await expect(header).toBeVisible()
  expect((await box(header)).width).toBeLessThanOrEqual(272)
})

test('@id:companies-280-2 signing out from the picker with the avatar leads to the sign-in page', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)
  await expect(page.getByRole('link', { name: 'Crear una empresa nueva' })).toBeVisible()

  await avatarOf(page, IN_THREE).click()
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeVisible()
})

test('@id:companies-280-3 a system page shows its icon beside the title and nothing at the right of the bar, with or without a session', async ({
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
    await expect(logoOf(page)).toBeVisible()
    await expect(page.getByRole('radiogroup')).toHaveCount(0)
    await expect(bar(page).getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('button', { name: new RegExp(IN_THREE) })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Ir al inicio' })).toBeVisible()
  }
})

test.describe('with a window of little height', () => {
  test.use({ viewport: { width: 1280, height: 420 } })

  test('@id:companies-280-4 a card that does not fit starts at the top, with the bar whole, and the page scrolls to the footer', async ({
    page,
  }) => {
    await signInWithCode(page, newEmail())
    await expect(page).toHaveURL(/\/companies\/new$/)
    await expect(page.getByLabel('Nombre de la empresa')).toBeVisible()

    await expect(bar(page)).toBeInViewport({ ratio: 1 })
    const banner = await box(bar(page))
    const card = await box(cardOf(page))
    // The card starts right under the bar, not centred in a space it overflows.
    expect(card.y).toBeGreaterThanOrEqual(banner.y + banner.height)
    expect(card.y).toBeLessThan(banner.y + banner.height + 48)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight),
    ).toBe(true)
    await expect(footer(page)).not.toBeInViewport()

    await page.mouse.wheel(0, 2000)

    await expect(footer(page)).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  })
})

test('@id:access-280-2 before signing in the footer asks to accept the terms, and with a session it only lists them', async ({
  page,
}) => {
  await page.goto('/login')
  await expect(title(page)).toBeVisible()

  await expect(footer(page)).toHaveText(NOTICE)
  // Text, not links, while the legal pages do not exist.
  await expect(footer(page).getByRole('link')).toHaveCount(0)

  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)
  await expect(page.getByRole('link', { name: 'Crear una empresa nueva' })).toBeVisible()

  await expect(footer(page)).toHaveText(LINKS)
  await expect(footer(page).getByRole('link')).toHaveCount(0)
})
