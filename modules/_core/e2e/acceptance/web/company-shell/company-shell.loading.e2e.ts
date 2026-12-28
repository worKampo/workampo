import { expect, type Page, test } from '@playwright/test'
import { openOwnCompany } from './company-shell.test-support'

// Ticket #718: going from one page of the company to another, the menu stays and only the content waits.

test.use({ locale: 'es-ES' })

const PAGE_DATA = /\/api\/t\/[^/]+\/(units|members|history)(\?|$)/

async function slow(page: Page, { url, ms }: { url: RegExp; ms: number }) {
  await page.route(url, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, ms))
    await route.continue()
  })
}

const go = async (page: Page, name: string) => {
  const nav = page.getByRole('navigation')
  const link = nav.getByRole('link', { name, exact: true })
  if (!(await link.isVisible()))
    await nav.getByRole('button', { name: 'Empresa', exact: true }).click()
  await link.click()
}

// Every whole-screen loader and every frame without a menu from now on.
const watchMenu = (page: Page) =>
  page.evaluate(() => {
    const seen = { loader: false, noMenu: false }
    Object.assign(window, { seen })
    const look = () => {
      if (document.querySelector('.app-loader')) seen.loader = true
      if (!document.querySelector('nav')?.checkVisibility()) seen.noMenu = true
      requestAnimationFrame(look)
    }
    look()
  })

const seenOf = (page: Page) => page.evaluate(() => (window as unknown as { seen: object }).seen)

const skeleton = (page: Page) => page.getByRole('main').getByRole('status', { name: 'Cargando' })

test('@id:companies-718-4 slow data shows the skeleton of the page in the content, as wide as the page, and the menu never leaves', async ({
  page,
}) => {
  await openOwnCompany(page)
  await slow(page, { url: PAGE_DATA, ms: 1500 })
  await watchMenu(page)

  await go(page, 'Equipo')

  await expect(skeleton(page)).toBeVisible()
  await expect(skeleton(page)).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('heading', { level: 1, name: 'Equipo' })).toBeVisible()
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Equipo', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  const waiting = await page.getByRole('main').boundingBox()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(skeleton(page)).toHaveCount(0)
  expect((await page.getByRole('main').boundingBox())?.width).toBe(waiting?.width)

  // From a wide page to a narrow one: the width is already the new page's.
  await go(page, 'Estructura')
  await expect(skeleton(page)).toBeVisible()
  const narrow = await page.getByRole('main').boundingBox()
  expect(narrow?.width).toBeLessThan(waiting?.width ?? 0)
  await expect(page.getByRole('button', { name: 'Añadir unidad' })).toBeVisible()
  expect((await page.getByRole('main').boundingBox())?.width).toBe(narrow?.width)
  expect(await seenOf(page)).toEqual({ loader: false, noMenu: false })
})

test('@id:companies-718-5 slow texts never bring the whole-screen loader back', async ({
  page,
}) => {
  await openOwnCompany(page)
  await slow(page, { url: /\/(team|lists|history)-[^/]+\.js$/, ms: 1000 })
  await watchMenu(page)

  await go(page, 'Equipo')

  await expect(skeleton(page)).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
  expect(await seenOf(page)).toEqual({ loader: false, noMenu: false })
})

test('@id:companies-718-10 with reduced motion the skeleton of the page does not move', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openOwnCompany(page)
  await slow(page, { url: PAGE_DATA, ms: 1500 })

  await go(page, 'Equipo')

  await expect(skeleton(page)).toBeVisible()
  const still = await skeleton(page).evaluate((region) =>
    [...region.querySelectorAll('*')].every(
      (node) => getComputedStyle(node).animationName === 'none',
    ),
  )
  expect(still).toBe(true)
})
