import { expect, test } from '@playwright/test'
import { MOBILE, openOwnCompany } from './company-shell.test-support'

test.use({ locale: 'es-ES' })

// Ticket #446. The side menu of the app: the top row, Empresa, releasing and pinning, the phone.

test('@id:companies-446-1 the top row has «Inicio» marked on the left and ⓘ on the right, and the list has no «Inicio»', async ({
  page,
}) => {
  await openOwnCompany(page)

  const nav = page.getByRole('navigation')
  const home = nav.getByRole('link', { name: 'Inicio' })
  const about = nav.getByRole('button', { name: 'Sobre worKampo' })
  await expect(home).toHaveAttribute('aria-current', 'page')
  await expect(home).toContainText('Inicio')
  await expect(nav.getByRole('link', { name: 'Inicio' })).toHaveCount(1)
  const homeBox = await home.boundingBox()
  const aboutBox = await about.boundingBox()
  if (!homeBox || !aboutBox) throw new Error('the top row is not laid out')
  expect(aboutBox.x).toBeGreaterThanOrEqual(homeBox.x + homeBox.width)
  expect(
    Math.abs(aboutBox.y + aboutBox.height / 2 - (homeBox.y + homeBox.height / 2)),
  ).toBeLessThan(homeBox.height)
})

test('@id:companies-729-3 the gap between «Inicio» and the tools leads to Inicio, and a tool keeps its own effect', async ({
  page,
}) => {
  const { slug } = await openOwnCompany(page)
  await page.goto(`/c/${slug}/structure`)
  const nav = page.getByRole('navigation', { name: 'Principal' })
  const about = nav.getByRole('button', { name: 'Sobre worKampo' })
  await expect(nav.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')

  await about.click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page).toHaveURL(/\/structure$/)

  const box = await about.boundingBox()
  if (!box) throw new Error('the top row is not laid out')
  await page.mouse.click(box.x - 3, box.y + box.height / 2)

  await expect(page).toHaveURL(new RegExp(`/c/${slug}/?$`))
})

// Not an example of its own: the menu cannot be given test pages here, so this checks the shown side with the
// real ones: the section is drawn, with a page the person can open. The empty section (example 446-2) is
// company-section.test.tsx, a component test with entries the role cannot open.
test('the «Empresa» section shows in the menu with a page the person can open', async ({
  page,
}) => {
  await openOwnCompany(page)

  // The sidebar is the only landmark with the menu at desktop width: the phone's copy is a dialog that
  // exists only once opened, and the company switcher's list only while it is open. The section starts
  // closed and names its list with aria-controls only while that list is mounted, so the button is found
  // by its role and name, opened, and only then asked for its list.
  const sidebar = page.getByRole('complementary')
  await expect(sidebar).toBeVisible()
  const sections = sidebar.getByRole('button', { name: 'Empresa' })
  await expect(sections).toHaveCount(1)
  await sections.click()
  const listId = await sections.getAttribute('aria-controls')
  if (!listId) throw new Error('the section does not name its list')
  await expect(page.locator(`[id="${listId}"]`).getByRole('link').first()).toBeVisible()
})

test('@id:companies-446-4 releasing the menu with the crossed pin or Ctrl + \\ folds it, and hovering floats it with the pin to fix it again', async ({
  page,
}) => {
  await openOwnCompany(page)
  const main = page.getByRole('main')
  await expect.poll(async () => (await main.boundingBox())?.x).toBeGreaterThanOrEqual(256)

  await page.getByRole('button', { name: 'Soltar menú lateral' }).click()
  await page.mouse.move(1000, 400)

  await expect.poll(async () => (await main.boundingBox())?.x).toBeLessThan(256)
  const folded = (await main.boundingBox())?.x
  await page.getByRole('navigation').hover()
  const pin = page.getByRole('button', { name: 'Fijar menú lateral' })
  await expect(pin).toBeVisible()
  expect((await main.boundingBox())?.x).toBe(folded)
  await pin.click()

  await expect.poll(async () => (await main.boundingBox())?.x).toBeGreaterThanOrEqual(256)
  await expect(page.getByRole('button', { name: 'Soltar menú lateral' })).toBeVisible()

  // The same, with the keyboard: Ctrl + \ releases the menu and, pressed again, pins it.
  await page.keyboard.press('Control+Backslash')
  await page.mouse.move(1000, 400)
  await expect.poll(async () => (await main.boundingBox())?.x).toBeLessThan(256)
  await page.keyboard.press('Control+Backslash')
  await expect.poll(async () => (await main.boundingBox())?.x).toBeGreaterThanOrEqual(256)
})

test('@id:companies-446-6 on a phone, in Inicio, the menu opens with «Inicio» and «Sobre worKampo» on top, and swiping it to the left closes it', async ({
  page,
}) => {
  await page.setViewportSize(MOBILE)
  await openOwnCompany(page)
  await page.getByRole('button', { name: 'Abrir menú' }).click()

  const menu = page.getByRole('dialog')
  const home = menu.getByRole('link', { name: 'Inicio' })
  const about = menu.getByRole('button', { name: 'Sobre worKampo' })
  await expect(home).toHaveAttribute('aria-current', 'page')
  await expect(about).toBeVisible()
  const homeBox = await home.boundingBox()
  const aboutBox = await about.boundingBox()
  const accountBox = await menu.getByRole('button', { name: /E2E/ }).boundingBox()
  if (!homeBox || !aboutBox || !accountBox) throw new Error('the side menu is not laid out')
  expect(aboutBox.y).toBeLessThan(accountBox.y)
  expect(homeBox.height).toBeGreaterThanOrEqual(44)
  expect(aboutBox.height).toBeGreaterThanOrEqual(44)
  const panel = await menu.boundingBox()
  if (!panel) throw new Error('the side menu is not laid out')

  // A finger down inside the panel, dragged 100 px towards its start edge, then lifted.
  const finger = await page.context().newCDPSession(page)
  const y = panel.y + panel.height / 2
  const x = panel.x + panel.width - 40
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (const step of [25, 50, 75, 100])
    await finger.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x - step, y }],
    })
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

  await expect(menu).toHaveCount(0)
})
