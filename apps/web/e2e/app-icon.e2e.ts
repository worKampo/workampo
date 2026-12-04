import { expect, test } from '@playwright/test'
import { APP_NAME } from '@workampo/i18n'

// Ticket 216: the app icon in the tab, bookmarks and home screen, served by the Worker's assets.
// Not an acceptance scenario: it cites no @id.

test('index.html links the icons and the manifest, and each one is served with its type', async ({
  page,
}) => {
  await page.goto('/login')

  const links = await page
    .locator('head link[rel="icon"], head link[rel="apple-touch-icon"], head link[rel="manifest"]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
  expect(links).toEqual([
    '/favicon.svg',
    '/favicon-32.png',
    '/favicon-16.png',
    '/apple-touch-icon.png',
    '/manifest.webmanifest',
  ])

  const manifestResponse = await page.request.get('/manifest.webmanifest')
  expect(manifestResponse.status()).toBe(200)
  const manifest = (await manifestResponse.json()) as {
    name: string
    short_name: string
    icons: { src: string }[]
  }
  expect([manifest.name, manifest.short_name]).toEqual([APP_NAME, APP_NAME])
  const files = [...links.slice(0, -1), ...manifest.icons.map((icon) => icon.src)]

  for (const file of files) {
    const response = await page.request.get(file as string)
    expect(response.status(), file as string).toBe(200)
    expect(response.headers()['content-type'], file as string).toMatch(
      file?.endsWith('.svg') ? /^image\/svg\+xml/ : /^image\/png/,
    )
  }
})
