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
  expect(aboutBox.x).toBeGreaterThan(homeBox.x + homeBox.width)
  expect(
    Math.abs(aboutBox.y + aboutBox.height / 2 - (homeBox.y + homeBox.height / 2)),
  ).toBeLessThan(homeBox.height)
})

test('@id:companies-446-2 a member of the company, its owner too, sees no «Empresa» in the menu', async ({
  page,
}) => {
  await openOwnCompany(page)

  await expect(page.getByRole('complementary')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Empresa' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Empresa' })).toHaveCount(0)
  await expect(page.getByText('Empresa', { exact: true })).toHaveCount(0)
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
