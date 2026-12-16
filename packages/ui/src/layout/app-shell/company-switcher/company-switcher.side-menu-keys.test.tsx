import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CURRENT, EIGHT, renderSwitcher, SWITCHER_LABELS } from './company-switcher.test-support'

// Ticket #447, comment «Teclado»: in the side menu of tablet and phone the switcher answers an external
// keyboard as the menu does. Enter or Space on the company (a button: the browser turns them into a click)
// unfold the rows with the focus on the current one, or in the search box; the arrows, Home and End move;
// Escape folds them back onto the company, without closing the panel; Tab folds them.
async function unfold(options: Parameters<typeof renderSwitcher>[0] = {}) {
  await renderSwitcher(options)
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const company = within(dialog).getByRole('button', { name: new RegExp(CURRENT) })
  act(() => company.focus())
  fireEvent.click(company)
  const link = (name: string) => within(dialog).getByRole('link', { name: new RegExp(name) })
  return { dialog, company, link }
}

it('@id:companies-447-2 in the side menu, unfolding puts the focus on the current company', async () => {
  const { link } = await unfold()

  await waitFor(() => expect(document.activeElement).toBe(link(CURRENT)))
})

it('@id:companies-447-2 in the side menu the arrows, Home and End move between the companies', async () => {
  const { link } = await unfold()
  await waitFor(() => expect(document.activeElement).toBe(link(CURRENT)))

  fireEvent.keyDown(link(CURRENT), { key: 'ArrowDown' })
  expect(document.activeElement).toBe(link('Sol Bakery'))
  fireEvent.keyDown(link('Sol Bakery'), { key: 'Home' })
  expect(document.activeElement).toBe(link('Clínica Norte'))
  fireEvent.keyDown(link('Clínica Norte'), { key: 'End' })
  expect(document.activeElement).toBe(link('Sol Bakery'))
  fireEvent.keyDown(link('Sol Bakery'), { key: 'ArrowUp' })
  expect(document.activeElement).toBe(link(CURRENT))
})

it('@id:companies-447-2 in the side menu the arrows go from the search box to the rows and back', async () => {
  const { dialog, link } = await unfold({ rows: EIGHT })
  const search = within(dialog).getByRole('searchbox', { name: SWITCHER_LABELS.search })
  await waitFor(() => expect(document.activeElement).toBe(search))

  fireEvent.keyDown(search, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(link('Ábaco Asesores'))
  fireEvent.keyDown(link('Ábaco Asesores'), { key: 'ArrowUp' })
  expect(document.activeElement).toBe(search)
})

it('@id:companies-447-2 in the side menu Escape folds the rows back onto the company and keeps the panel open', async () => {
  const { dialog, company, link } = await unfold()
  await waitFor(() => expect(document.activeElement).toBe(link(CURRENT)))

  const kept = !fireEvent.keyDown(link(CURRENT), { key: 'Escape' })

  expect(kept).toBe(true)
  expect(company.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(company)
  expect(screen.getByRole('dialog', { name: 'Menú' })).toBe(dialog)
})

it('@id:companies-447-2 in the side menu Tab folds the rows', async () => {
  const { company, link } = await unfold()
  await waitFor(() => expect(document.activeElement).toBe(link(CURRENT)))

  fireEvent.keyDown(link(CURRENT), { key: 'Tab' })

  expect(company.getAttribute('aria-expanded')).toBe('false')
})

it('@id:companies-447-2 in the side menu Escape on the company with the rows open folds them, not the panel', async () => {
  const { dialog, company } = await unfold()
  act(() => company.focus())

  const kept = !fireEvent.keyDown(company, { key: 'Escape' })

  expect(kept).toBe(true)
  expect(company.getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('dialog', { name: 'Menú' })).toBe(dialog)
})
