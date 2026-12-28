import { type Browser, expect, type Locator, type Page } from '@playwright/test'
import { enterCode, validCode } from '../../../../../../e2e/support/acceptance-support'
import { baseUrl, type Company } from '../structure.test-support'
import { openTeam } from './company-team.test-support'

// Ticket #411: the invite drawer of Empresa › Equipo by role and accessible name, the invitations as the API reads
// them, and the CSV of links.

// Node's module through a non-literal import: this tsconfig has no Node types.
const FILES: string = 'node:fs'
type Files = { readFileSync: (path: string, encoding: 'utf8') => string }

export const emailFor = (name: string) =>
  `${name}.${crypto.randomUUID().slice(0, 8)}@northwind.example`

const inviteDrawer = (page: Page) => page.getByRole('dialog', { name: 'Invitar miembros' })

export async function openInvite(page: Page, slug: string) {
  await openTeam(page, slug)
  await page.getByRole('button', { name: 'Invitar', exact: true }).click()
  const drawer = inviteDrawer(page)
  await expect(drawer).toBeVisible()

  return drawer
}

export const emailsField = (drawer: Locator) =>
  drawer.getByRole('textbox', { name: 'Direcciones de email' })

// The tag of an address, by the button that takes it away.
export const tag = (drawer: Locator, email: string) =>
  drawer.getByRole('button', { name: `Quitar ${email}`, exact: true })

async function addEmails(drawer: Locator, emails: readonly string[]) {
  for (const email of emails) {
    await emailsField(drawer).fill(email)
    await emailsField(drawer).press('Enter')
    await expect(tag(drawer, email)).toBeVisible()
  }
}

// A radio's name carries the description of the role after its own name.
export const role = (drawer: Locator, name: string) =>
  drawer
    .getByRole('radiogroup', { name: 'Rol' })
    .getByRole('radio', { name: new RegExp(`^${name}`) })

async function pickUnit(drawer: Locator, unit: string) {
  await drawer.getByLabel('Dónde').click()
  await drawer
    .page()
    .getByRole('menuitemradio', { name: new RegExp(unit) })
    .click()
  await expect(drawer.getByLabel('Dónde')).toContainText(unit)
}

export async function fillInvite(
  drawer: Locator,
  { emails, unit = 'Sede Norte' }: { emails: readonly string[]; unit?: string },
) {
  await addEmails(drawer, emails)
  await role(drawer, 'Miembro').check()
  await pickUnit(drawer, unit)
}

export const createButton = (drawer: Locator, count: number) =>
  drawer.getByRole('button', {
    name: `Crear ${count} ${count === 1 ? 'invitación' : 'invitaciones'}`,
    exact: true,
  })

export const handOff = (drawer: Locator) =>
  drawer.getByRole('group', { name: 'Envíalo tú: no enviamos emails' })

export const downloadButton = (drawer: Locator) =>
  drawer.getByRole('button', { name: 'Descargar enlaces (CSV)' })

// The rows of the downloaded CSV, the header first. No value of these has a separator inside.
export async function downloadedLinks(drawer: Locator) {
  const waiting = drawer.page().waitForEvent('download')
  await downloadButton(drawer).click()
  const path = await (await waiting).path()
  const { readFileSync }: Files = await import(FILES)
  const lines = readFileSync(path, 'utf8')
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
  const separator = lines[0]?.includes(';') ? ';' : ','

  return lines.map((line) => line.split(separator).map((cell) => cell.replace(/^"|"$/g, '')))
}

type Listed = {
  items: { id: string; type: string; email: string }[]
  counts: { state: Record<string, number> }
}

// The invitations of the company's list, by the session of the page.
export async function invitationsOf(page: Page, { slug }: Company) {
  const response = await page.request.get(`/api/t/${slug}/members`)
  expect(response.status()).toBe(200)

  return ((await response.json()) as Listed).items.filter((item) => item.type === 'invitation')
}

// One invitation made through the API, for the scenarios that start with it already there.
export async function inviteByApi(
  page: Page,
  { company, unitId, email }: { company: Company; unitId: string; email: string },
) {
  const response = await page.request.post(`/api/t/${company.slug}/invitations`, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { items: [{ email, roleKey: 'member', unitId }] },
  })
  expect(response.status()).toBe(201)
  const [invitation] = ((await response.json()) as { items: { id: string }[] }).items
  if (!invitation) throw new Error('the creation answered no invitation')

  return invitation.id
}

// Who is invited (#412, #692), in a browser of their own.
export async function browserOf(browser: Browser) {
  const context = await browser.newContext({
    ...baseUrl(),
    ignoreHTTPSErrors: true,
    locale: 'es-ES',
  })

  return await context.newPage()
}

export const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click()

export async function acceptWithCode(page: Page, email: string) {
  await press(page, 'Aceptar y continuar')
  await expect(page.getByText(email)).toBeVisible()
  await enterCode(page, await validCode(email))
}

export async function linkOf(page: Page, { company, id }: { company: Company; id: string }) {
  const response = await page.request.get(`/api/t/${company.slug}/invitations/${id}`)
  expect(response.status()).toBe(200)

  return ((await response.json()) as { link: string | null }).link
}
