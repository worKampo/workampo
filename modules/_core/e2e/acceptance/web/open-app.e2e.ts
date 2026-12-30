import { expect, test } from '@playwright/test'

for (const path of ['/en/', '/en/docs/'])
  test(`@id:public-site-778-1 in English the link to enter says «Open app», in the header and the footer of ${path}`, async ({
    page,
  }) => {
    await page.goto(path)

    for (const place of ['header', 'footer'])
      await expect(
        page.locator(place).getByRole('link', { name: 'Open app', exact: true }),
      ).toHaveAttribute('href', '/login?lang=en')
  })
