import { expect, test } from '@playwright/test'

// Note 679: the notice of the contact's copy button, on the compiled page.

test('a second click before the first copy ends keeps the button’s notice the whole time', async ({
  page,
}) => {
  // Each copy ends when the test says, so the second click lands while the first is still copying.
  await page.addInitScript(() => {
    const ending: (() => void)[] = []
    Object.assign(window, { endCopy: () => ending.shift()?.() })
    navigator.clipboard.writeText = () => new Promise<void>((end) => ending.push(end))
  })
  await page.clock.install()
  await page.goto('/es/')
  const copy = page.locator('[data-copy]')
  const endCopy = () =>
    page.evaluate(() => (window as unknown as { endCopy: () => void }).endCopy())
  await copy.click()
  await copy.click()
  await endCopy()
  await page.clock.runFor(1500)
  await endCopy()
  await page.clock.runFor(1000)

  await expect(copy).toHaveText('Copiada')
  await page.clock.runFor(1500)
  await expect(copy).toHaveText('Copiar la dirección')
})
