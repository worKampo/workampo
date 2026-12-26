import { expect, type Page, test } from '@playwright/test'

// Ticket #438: what the help's pages must keep whatever Starlight brings, on the compiled page.

const PAGES = ['/es/docs/', '/es/docs/bo/']

async function violations(page: Page) {
  const blocked: string[] = []
  await page.exposeFunction('reportBlocked', (what: string) => blocked.push(what))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const { reportBlocked } = window as Window & { reportBlocked?: (what: string) => void }
      reportBlocked?.(`${event.violatedDirective} ${event.blockedURI}`)
    })
  })
  return blocked
}

for (const path of PAGES) {
  test(`${path} carries the content policy and breaks none of it`, async ({ page }) => {
    const blocked = await violations(page)
    const response = await page.goto(path)
    await page.waitForLoadState('networkidle')

    expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")
    expect(blocked).toEqual([])
  })
}

test('the button of the title copies the address of the page and says so', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/es/docs/#top')
  await page.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(page.getByRole('status')).toHaveText('Enlace copiado')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL('/es/docs/', page.url()).href,
  )
})

test('when the browser refuses to copy, the address stays there to select by hand', async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
  })
  await page.goto('/es/docs/')
  await page.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(page.getByRole('status')).toHaveText(
    `No se ha podido copiar. Selecciónalo y cópialo a mano: ${new URL('/es/docs/', page.url()).href}`,
  )
})

test('a copy refused after a good one keeps its notice', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.clock.install()
  await page.goto('/es/docs/')
  const copy = page.getByRole('button', { name: 'Copiar enlace' })
  await copy.click()
  await expect(page.getByRole('status')).toHaveText('Enlace copiado')

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
  })
  await copy.click()
  await expect(page.getByRole('status')).toContainText('No se ha podido copiar')
  await page.clock.runFor(3000)
  await expect(page.getByRole('status')).toContainText('No se ha podido copiar')
})

test('a second click before the first copy ends keeps its notice the whole time', async ({
  page,
}) => {
  // Each copy ends when the test says, so the second click lands while the first is still copying.
  await page.addInitScript(() => {
    const ending: (() => void)[] = []
    Object.assign(window, { endCopy: () => ending.shift()?.() })
    navigator.clipboard.writeText = () => new Promise<void>((end) => ending.push(end))
  })
  await page.clock.install()
  await page.goto('/es/docs/')
  const copy = page.getByRole('button', { name: 'Copiar enlace' })
  const endCopy = () =>
    page.evaluate(() => (window as unknown as { endCopy: () => void }).endCopy())
  await copy.click()
  await copy.click()
  await endCopy()
  await page.clock.runFor(1500)
  await endCopy()
  await page.clock.runFor(1000)

  await expect(page.getByRole('status')).toHaveText('Enlace copiado')
  await page.clock.runFor(1500)
  await expect(page.getByRole('status')).toHaveText('')
})

test('only the help’s home says its link is the current page', async ({ page }) => {
  const current = page.locator('a[aria-current="page"]')
  await page.goto('/es/docs/')
  await expect(current).toHaveCount(2)
  await page.goto('/es/docs/bo/')
  await expect(current).toHaveCount(0)
})

test('on a phone the button stays beside a title that fills the line', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/es/docs/bo/')
  const title = await page.getByRole('heading', { level: 1 }).boundingBox()
  const button = await page.getByRole('button', { name: 'Copiar enlace' }).boundingBox()
  if (!title || !button) throw new Error('the title is not laid out')

  expect(button.y).toBeLessThan(title.y + title.height)
})
