import { expect, type Page, test } from '@playwright/test'

// Tickets #438, #673, #753 and #672: what the pages of the help and of legal must keep whatever Starlight brings, on the compiled page.

const PAGES = [
  '/es/docs/',
  '/es/docs/bo/',
  '/es/docs/structure/',
  '/es/docs/changelog/',
  '/es/legal/cookies/',
]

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

// The notice of the title's button; the home has another, the search's.
const copyStatus = (page: Page) => page.locator('.titled').first().getByRole('status')

// At /docs the page is in the browser's language, English here.
for (const [path, found] of [
  ['/es/docs/?q=mover', '1 guía encontrada'],
  ['/docs?q=tree', '1 guide found'],
] as const)
  test(`the search at ${path} breaks nothing of the content policy, which stays strict`, async ({
    page,
  }) => {
    const blocked = await violations(page)
    const response = await page.goto(path)

    await expect(page.getByText(found)).toHaveRole('status')
    expect(response?.headers()['content-security-policy']).not.toContain('unsafe')
    expect(blocked).toEqual([])
  })

test('when the search cannot be loaded, it says so and the topics stay', async ({ page }) => {
  await page.route('**/pagefind/**', (route) => route.abort())
  await page.goto('/es/docs/?q=mover')

  await expect(page.getByText('No se ha podido buscar')).toHaveRole('status')
  await expect(page.locator('main section')).toHaveCount(4)
  await expect(page.locator('main section').last()).toBeVisible()
})

// The words of the index, and what the engine needs to start: it says nothing when either is missing.
for (const file of ['index/*', '*.pf_meta'])
  test(`when only ${file} of the search cannot be loaded, it says so, and searching again works`, async ({
    page,
    context,
  }) => {
    let cut = 0
    await context.route(`**/pagefind/${file}`, (route) => {
      cut++
      return route.abort()
    })
    await page.goto('/es/docs/?q=mover')
    await expect(page.getByText('No se ha podido buscar')).toHaveRole('status')
    expect(cut).toBeGreaterThan(0)

    await context.unroute(`**/pagefind/${file}`)
    await page.getByRole('searchbox').press('Enter')
    await expect(page.getByText('1 guía encontrada')).toHaveRole('status')
  })

test('what was typed is shown as text, never as part of the page', async ({ page }) => {
  await page.goto(`/es/docs/?q=${encodeURIComponent('<img src=x>$& zzzz')}`)

  await expect(page.getByText('Ninguna guía habla de «<img src=x>$& zzzz»')).toBeVisible()
  await expect(page.locator('main img')).toHaveCount(0)
})

test('the button of the title copies the address of the page and says so', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/es/docs/#top')
  await page.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(copyStatus(page)).toHaveText('Enlace copiado')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL('/es/docs/', page.url()).href,
  )
})

test('the button of a section copies its address, and says so beside it', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/es/docs/structure/')
  const section = page.locator('.titled').filter({ hasText: 'Mover una unidad' })
  await section.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(section.getByRole('status')).toHaveText('Enlace copiado')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL('/es/docs/structure/#move', page.url()).href,
  )
})

test('each link of «En esta guía» leads to its section', async ({ page }) => {
  await page.goto('/es/docs/structure/')
  const links = page.getByRole('navigation', { name: 'En esta guía' }).getByRole('link')
  const targets = await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))

  expect(targets).toHaveLength(7)
  for (const target of targets) await expect(page.locator(`h2${target}`)).toHaveCount(1)
})

for (const theme of ['light', 'dark'] as const)
  test(`with the ${theme} theme, a guide shows and loads only its ${theme} capture`, async ({
    page,
  }) => {
    const loaded: string[] = []
    page.on('request', (request) => {
      const capture = request.url().match(/structure-(\w+)\./)?.[1]
      if (capture) loaded.push(capture)
    })
    await page.emulateMedia({ colorScheme: theme })
    await page.goto('/es/docs/structure/')
    const capture = page.getByRole('img', { name: /Estructura con dos sedes/ })

    await expect(capture).toHaveAttribute('src', new RegExp(`structure-${theme}\\.`))
    await capture.scrollIntoViewIfNeeded()
    await expect(capture).toHaveJSProperty('complete', true)
    // A broken image is complete too, with no width.
    await expect(capture).not.toHaveJSProperty('naturalWidth', 0)
    expect(loaded).toEqual([theme])
  })

test('when the browser refuses to copy, the address stays there to select by hand', async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
  })
  await page.goto('/es/docs/')
  await page.getByRole('button', { name: 'Copiar enlace' }).click()

  await expect(copyStatus(page)).toHaveText(
    `No se ha podido copiar. Selecciónalo y cópialo a mano: ${new URL('/es/docs/', page.url()).href}`,
  )
})

test('a copy refused after a good one keeps its notice', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.clock.install()
  await page.goto('/es/docs/')
  const copy = page.getByRole('button', { name: 'Copiar enlace' })
  await copy.click()
  await expect(copyStatus(page)).toHaveText('Enlace copiado')

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
  })
  await copy.click()
  await expect(copyStatus(page)).toContainText('No se ha podido copiar')
  await page.clock.runFor(3000)
  await expect(copyStatus(page)).toContainText('No se ha podido copiar')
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

  await expect(copyStatus(page)).toHaveText('Enlace copiado')
  await page.clock.runFor(1500)
  await expect(copyStatus(page)).toHaveText('')
})

test('only the help’s home says its link is the current page', async ({ page }) => {
  const current = page.locator('a[aria-current="page"]')
  await page.goto('/es/docs/')
  await expect(current).toHaveCount(2)
  await page.goto('/es/docs/bo/')
  await expect(current).toHaveCount(0)
  // In a guide it is the guide's own in the index; the help's says only that you are inside.
  await page.goto('/es/docs/structure/')
  await expect(current).toHaveText(['Unidades: la estructura de tu empresa'])
  await expect(page.locator('header a[aria-current="true"]')).toHaveText('Ayuda')
})

test('on a phone the button stays beside a title that fills the line', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/es/docs/bo/')
  const title = await page.getByRole('heading', { level: 1 }).boundingBox()
  const button = await page.getByRole('button', { name: 'Copiar enlace' }).boundingBox()
  if (!title || !button) throw new Error('the title is not laid out')

  expect(button.y).toBeLessThan(title.y + title.height)
})
