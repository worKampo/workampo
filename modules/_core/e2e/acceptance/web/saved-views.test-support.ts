import { type APIRequestContext, expect, type Page } from '@playwright/test'

// Ticket #356: the views each person saves in a table, the same pieces on every page that has them.

type Table = 'core.units' | 'core.history'
type SavedViews = { items: { id: string; name: string }[]; last: string | null; full: boolean }

// More than any cap: filling it always ends.
const MOST_VIEWS = 100

export const NAME_TAKEN = 'Ya hay una vista con ese nombre'

// The views button, whatever view it names.
export const viewsButton = (page: Page) => page.getByRole('button', { name: /^(Vistas$|Vista: )/ })
export const compactViews = (page: Page) =>
  page.getByRole('button', { name: 'Vistas', exact: true })
export const currentView = (page: Page, name: string) =>
  page.getByRole('button', { name: `Vista: ${name}`, exact: true })
export const filtersButton = (page: Page) => page.getByRole('button', { name: /^Filtros/ })
export const savedGroup = (page: Page) =>
  page.getByRole('menu').getByRole('group', { name: 'Guardadas' })
export const viewAction = (page: Page, name: string) =>
  page.getByRole('menuitem', { name, exact: true })
export const nameField = (page: Page) =>
  page.getByRole('dialog').getByRole('textbox', { name: 'Nombre de la vista' })
export const params = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)

export async function openViews(page: Page) {
  await viewsButton(page).click()
  await expect(page.getByRole('menu')).toBeVisible()
}

export async function chooseView(page: Page, name: string) {
  await openViews(page)
  await page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click()
}

export async function chooseAction(page: Page, name: string) {
  await openViews(page)
  await viewAction(page, name).click()
}

// Writes the name in the open dialog and presses «Guardar».
export async function submitName(page: Page, name: string) {
  await nameField(page).fill(name)
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar', exact: true }).click()
}

// Saves what the table shows as a view, which becomes the current one with nothing changed. Its id.
export async function saveView(
  page: Page,
  { name, action = 'Guardar vista…' }: { name: string; action?: string },
) {
  await chooseAction(page, action)
  await submitName(page, name)
  await expect(currentView(page, name)).toBeVisible()
  await expect.poll(() => Object.keys(params(page))).toEqual(['view'])

  return params(page).view ?? ''
}

export async function savedViews(
  api: APIRequestContext,
  { slug, table }: { slug: string; table: Table },
) {
  const response = await api.get(`/api/t/${slug}/views?table=${table}`)
  expect(response.status()).toBe(200)

  return (await response.json()) as SavedViews
}

export const createView = (
  api: APIRequestContext,
  { slug, name }: { slug: string; name: string },
) =>
  api.post(`/api/t/${slug}/views`, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      table: 'core.units',
      name,
      state: { q: 'Almacén', sort: 'name', hidden: [], pageSize: 50, f: {} },
    },
  })

// Views saved in Estructura until the API says there is no room for another.
export async function fillViews(api: APIRequestContext, slug: string) {
  for (let count = 1; count <= MOST_VIEWS; count++) {
    expect(
      (await createView(api, { slug, name: `Vista ${String(count).padStart(3, '0')}` })).status(),
    ).toBe(201)
    if ((await savedViews(api, { slug, table: 'core.units' })).full) return
  }
  throw new Error(`no cap after ${MOST_VIEWS} views`)
}
