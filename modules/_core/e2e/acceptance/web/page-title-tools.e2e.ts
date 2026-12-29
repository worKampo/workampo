import { type APIRequestContext, expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'
import { openStructure } from './structure/structure.page.test-support'
import { ownNorthwind } from './structure.test-support'

// Ticket #359: the link icon and the «?» by the title of every page. The «?» and the check of the help
// articles came with the help (#438). E4 (tabs) is in company-roles.e2e.ts, the first page with them. E7 (no
// «?» with the help off) is proved by the component tests next to the code: the real app no longer shows it.
test.use({ locale: 'es-ES' })

const COPY = 'Copiar enlace'
const HELP = /Ayuda sobre esta página/
const PANEL_HELP = /Ayuda sobre este panel/

// Playwright's cwd is apps/web.
const ROOT = '../..'
const ARTICLES = `${ROOT}/apps/marketing/src/content/docs/es`
// Node's modules through a non-literal import: this tsconfig has no Node types.
const CHILD_PROCESS: string = 'node:child_process'
const FILE_SYSTEM: string = 'node:fs'
const PROCESS: string = 'node:process'
const UTIL: string = 'node:util'
type ChildProcess = {
  spawnSync: (
    command: string,
    options: {
      cwd: string
      encoding: 'utf8'
      shell: true
      timeout: number
      env: Record<string, string | undefined>
    },
  ) => { status: number | null; stdout: string; stderr: string }
}
type FileSystem = {
  existsSync: (path: string) => boolean
  mkdirSync: (path: string, options: { recursive: true }) => string | undefined
  rmSync: (path: string, options: { force: true; recursive?: true }) => void
  writeFileSync: (path: string, data: string) => void
}

// Runs `check` with a help article for `key` written, and always removes what it wrote. An article that
// was already there is left as it is.
async function withArticle(key: string, check: () => Promise<void>) {
  const { existsSync, mkdirSync, rmSync, writeFileSync }: FileSystem = await import(FILE_SYSTEM)
  const file = `${ARTICLES}/${key}.md`
  if (existsSync(file)) return check()
  const made = mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true })
  try {
    writeFileSync(file, `---\ntitle: ${key}\n---\n\nE2E article.\n`)
    await check()
  } finally {
    rmSync(file, { force: true })
    if (made) rmSync(made, { force: true, recursive: true })
  }
}

// `pnpm help:report`, which runs the coverage test that the CI runs too.
async function helpReport() {
  const { spawnSync }: ChildProcess = await import(CHILD_PROCESS)
  const { env }: { env: Record<string, string | undefined> } = await import(PROCESS)
  const { stripVTControlCharacters }: { stripVTControlCharacters: (text: string) => string } =
    await import(UTIL)
  const { status, stdout, stderr } = spawnSync('pnpm help:report', {
    cwd: ROOT,
    encoding: 'utf8',
    shell: true,
    timeout: 150_000,
    env: { ...env, FORCE_COLOR: '0' },
  })

  return { status, output: stripVTControlCharacters(`${stdout}\n${stderr}`) }
}

// The keys the report lists as having no article: the lines after its count.
function missingKeys(output: string) {
  const lines = output.split(/\r?\n/)
  const at = lines.findIndex((line) => /HELP_MISSING \d+/.test(line))
  expect(at, output).toBeGreaterThanOrEqual(0)
  const count = Number(lines[at]?.match(/HELP_MISSING (\d+)/)?.[1])

  return lines.slice(at + 1, at + 1 + count).map((line) => line.trim().split(' ').at(-1))
}

const random = () => crypto.randomUUID().slice(0, 8)

async function createCompany(
  api: APIRequestContext,
  { name, slug }: { name: string; slug: string },
) {
  const response = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(response.status()).toBe(201)
}

// A signed-in person with a company, standing on its Inicio.
async function openHome(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-acme-${random()}`
  await createCompany(page.request, { name: 'Acme', slug })
  await page.goto(`/c/${slug}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido a Acme' })).toBeVisible()

  return slug
}

test.describe('with a mouse', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

  test('@id:companies-359-1 hovering the title of Inicio and pressing the link icon copies the page URL', async ({
    page,
  }) => {
    const slug = await openHome(page)
    const icon = page.getByRole('button', { name: COPY })
    // The fade lives on the button's wrapper, so the press transition stays on the button.
    const fade = icon.locator('xpath=..')
    // Hidden until the pointer is on the title row.
    await expect(fade).toHaveCSS('opacity', '0')

    await page.getByRole('heading', { level: 1 }).hover()
    await expect(fade).toHaveCSS('opacity', '1')
    await icon.click()

    await expect(page.getByText('Enlace copiado')).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toBe(page.url())
    expect(new URL(copied).pathname).toMatch(new RegExp(`^/c/${slug}/?$`))
  })

  test('@id:companies-359-1 the link icon is there with the keyboard, and the picker has it too', async ({
    page,
  }) => {
    await openHome(page)
    const icon = page.getByRole('button', { name: COPY })

    await icon.focus()

    await expect(icon.locator('xpath=..')).toHaveCSS('opacity', '1')
    await page.goto('/companies')
    await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
    await expect(page.getByRole('button', { name: COPY })).toHaveCount(1)
  })

  test('@id:companies-359-2 when the browser does not let it write, the notice is an error with the URL', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      // What a browser with no permission does: the write is rejected.
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
        configurable: true,
      })
    })
    await openHome(page)

    await page.getByRole('heading', { level: 1 }).hover()
    await page.getByRole('button', { name: COPY }).click()

    const notice = page.getByRole('alert').filter({ hasText: 'No se ha podido copiar' })
    await expect(notice).toContainText(`Selecciónalo y cópialo a mano: ${page.url()}`)
    await expect(page.getByText('Enlace copiado')).toHaveCount(0)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })

  test('@id:companies-359-3 the link icon is by the title with no hover', async ({ page }) => {
    await openHome(page)

    const icon = page.getByRole('button', { name: COPY })

    await expect(icon).toBeVisible()
    await expect(icon.locator('xpath=..')).toHaveCSS('opacity', '1')
  })
})

test('@id:companies-359-5 the «?» of the company picker is by the title with no hover', async ({
  page,
}) => {
  await openHome(page)
  await page.goto('/companies')
  await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
  await page.mouse.move(0, 0)

  const help = page.getByRole('link', { name: HELP })

  await expect(help).toBeVisible()
  await expect(help).toHaveAttribute('target', '_blank')
  // Playwright counts a transparent element as visible.
  const opacity = await help.evaluate((link) => {
    let total = 1
    for (let at: Element | null = link; at; at = at.parentElement)
      total *= Number(getComputedStyle(at).opacity)

    return total
  })
  expect(opacity).toBe(1)
})

test('@id:companies-359-6 the «?» of Inicio leads to /docs/home with no slug, and the picker to /docs/companies', async ({
  page,
}) => {
  await openHome(page)
  const help = page.getByRole('link', { name: HELP })
  await expect(help).toHaveAttribute('href', '/docs/home')

  await page.goto('/companies')

  await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
  await expect(help).toHaveAttribute('href', '/docs/companies')
})

test.describe('the check of the help articles', () => {
  // It runs the tests of the core module.
  test.describe.configure({ timeout: 180_000 })

  test('@id:companies-359-8 the report lists the keys with no article and does not fail', async () => {
    await withArticle('home', async () => {
      const { status, output } = await helpReport()

      expect(status, output).toBe(0)
      const missing = missingKeys(output)
      expect(missing).toContain('companies')
      expect(missing).not.toContain('home')
    })
  })

  test('@id:companies-359-9 an article with no page fails the check and is named', async () => {
    await withArticle('team/old', async () => {
      const { status, output } = await helpReport()

      expect(status, output).not.toBe(0)
      expect(output).toContain('team/old')
    })
  })
})

// The real pages that name their own key: Estructura and Historial, and the section of their drawers.
test('@id:companies-359-11 a page that declares its help key links its «?» there', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page, { empty: true })
  await openStructure(page, company.slug)
  await expect(page.getByRole('link', { name: HELP })).toHaveAttribute('href', '/docs/structure')

  await page.getByRole('button', { name: 'Añadir unidad' }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: PANEL_HELP })).toHaveAttribute(
    'href',
    '/docs/structure#new',
  )

  await page.goto(`/c/${company.slug}/history`)
  await expect(page.getByRole('heading', { level: 1, name: 'Historial' })).toBeVisible()
  await expect(page.getByRole('link', { name: HELP })).toHaveAttribute('href', '/docs/history')
})

test('@id:companies-359-10 a page that does not exist inside my company has no link icon nor «?»', async ({
  page,
}) => {
  const slug = await openHome(page)

  await page.goto(`/c/${slug}/no-existe`)

  await expect(
    page.getByRole('heading', { level: 1, name: 'No encontramos esta página' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: COPY })).toHaveCount(0)
  await expect(page.getByRole('link', { name: HELP })).toHaveCount(0)
})
