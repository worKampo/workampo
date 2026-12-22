import { expect, type Locator, type Page } from '@playwright/test'

// Ticket #73: the pieces of Empresa › Estructura the scenarios look for, by role and accessible name.

export async function openStructure(page: Page, slug: string) {
  await page.goto(`/c/${slug}/structure`)
  await expect(page.getByRole('heading', { level: 1, name: 'Estructura' })).toBeVisible()
}

// The tree's rows, the company's first (#613: a list, not a table).
export const unitRows = (page: Page) =>
  page.getByRole('list', { name: /unidades/i }).getByRole('listitem')

// A unit's row, by the link of its name.
export const unitRow = (page: Page, name: string) =>
  unitRows(page).filter({ has: page.getByRole('link', { name, exact: true }) })

export const rowMenu = (page: Page, name: string) =>
  page.getByRole('button', { name: `Acciones de ${name}` })

// The indent level: the company's children start at the first one, 0.
export async function levelOf(row: Locator) {
  return Number(await row.getAttribute('data-depth'))
}

// Opens a unit's record from its row.
export async function openRecord(page: Page, name: string) {
  await unitRow(page, name).getByRole('link', { name, exact: true }).click()
  const drawer = page.getByRole('dialog', { name })
  await expect(drawer).toBeVisible()

  return drawer
}

// The figures are the person's preference: folded, their summary button unfolds them.
export async function figures(page: Page) {
  const group = page.getByRole('radiogroup', { name: 'Cifras' })
  if (!(await group.isVisible()))
    await page.getByRole('button', { name: /Unidades activas/ }).click()
  await expect(group).toBeVisible()

  return group
}

export const toast = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: text })
