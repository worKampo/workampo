import { expect, type Page, test } from '@playwright/test'

// Ticket #439: the changelog at /docs/changelog and its feed. The suite's build shows the drafts, as staging's.
test.use({ locale: 'es-ES' })

const TITLES = { es: 'Novedades', en: 'What’s new', ca: 'Novetats' } as const

const entries = (page: Page) => page.locator('main article')

test('@id:public-site-439-1 /docs/changelog shows the entries from the newest to the oldest, each with its date', async ({
  page,
}) => {
  const response = await page.goto('/docs/changelog')

  expect(response?.status()).toBe(200)
  expect(new URL(page.url()).pathname).toBe('/docs/changelog')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { level: 1, name: TITLES.es, exact: true })).toBeVisible()
  const days = await entries(page)
    .locator('time')
    .evaluateAll((times) => times.map((time) => time.getAttribute('datetime') ?? ''))
  expect(days.length).toBeGreaterThan(0)
  expect(days).toHaveLength(await entries(page).count())
  expect(days).toEqual([...days].sort().reverse())
})

test('@id:public-site-439-3 the feed of each language is valid RSS with the entries of its page', async ({
  page,
}) => {
  for (const [language, title] of Object.entries(TITLES)) {
    await page.goto(`/${language}/docs/changelog/`)
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
    const shown = await entries(page).evaluateAll((all) =>
      all.map((entry) => ({
        id: entry.querySelector('h2')?.id,
        title: entry.querySelector('h2')?.textContent?.trim(),
        day: entry.querySelector('time')?.getAttribute('datetime'),
      })),
    )
    const address = await page.locator('main a[type="application/rss+xml"]').getAttribute('href')
    expect(address).toBe(`/${language}/docs/changelog/rss.xml`)
    await expect(page.locator('head link[type="application/rss+xml"]')).toHaveAttribute(
      'href',
      address ?? '',
    )

    const response = await page.request.get(address ?? '')

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('xml')
    const feed = await page.evaluate(readFeed, await response.text())
    expect(feed.error).toBe(false)
    expect(feed.root).toBe('rss 2.0')
    expect(feed.channel).toEqual([expect.stringContaining(title), expect.any(String), language])
    expect(feed.items).toEqual(shown)
  }
})

test('the header and the footer of the landing and of the help lead to the changelog in their language', async ({
  page,
}) => {
  for (const [language, name] of Object.entries(TITLES))
    for (const path of [`/${language}/`, `/${language}/docs/`]) {
      await page.goto(path)

      for (const place of ['header', 'footer'])
        await expect(page.locator(place).getByRole('link', { name, exact: true })).toHaveAttribute(
          'href',
          `/${language}/docs/changelog/`,
        )
    }

  await page.goto('/docs/changelog')
  await expect(page.locator('header').getByRole('link', { name: TITLES.es })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('the button of an entry copies its address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/es/docs/changelog/')
  const entry = entries(page).first()
  const id = await entry.getByRole('heading', { level: 2 }).getAttribute('id')

  await entry.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(entry.getByRole('status')).toHaveText('Enlace copiado')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL(`/es/docs/changelog/#${id}`, page.url()).href,
  )
})

// In the page, whose parser says whether the feed is well formed.
function readFeed(xml: string) {
  const feed = new DOMParser().parseFromString(xml, 'text/xml')
  const text = (parent: Element | null, tag: string) =>
    parent?.querySelector(`:scope > ${tag}`)?.textContent ?? ''
  const channel = feed.querySelector('channel')

  return {
    error: feed.querySelector('parsererror') !== null,
    root: `${feed.documentElement.tagName} ${feed.documentElement.getAttribute('version')}`,
    channel: ['title', 'description', 'language'].map((tag) => text(channel, tag)),
    items: [...feed.querySelectorAll('item')].map((item) => ({
      id: new URL(text(item, 'link')).hash.slice(1),
      title: text(item, 'title'),
      day: new Date(text(item, 'pubDate')).toISOString().slice(0, 10),
    })),
  }
}
