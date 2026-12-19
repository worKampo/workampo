import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { baseState, memberConfig } from '../test-support/ui/sample.test-support'
import { renderSearch } from './toolbar.test-support'

// #395, «Búsqueda de la tabla: fondo blanco (`--surface`)».
const box = () => screen.getByRole('searchbox', { name: 'Buscar miembro' }) as HTMLInputElement

it("#395 the search is a labelled search box with the list's placeholder and the state's text", async () => {
  await renderSearch({ state: baseState({ q: 'ana' }) })

  expect(box().placeholder).toBe('Buscar miembro')
  expect(box().value).toBe('ana')
})

it('#395 the search box has the white surface (`--surface`), not the field fill', async () => {
  await renderSearch()

  expect(box().className.split(/\s+/)).toContain('bg-surface')
})

it('#395 typing sets the search and goes back to page 1, keeping sort and filters', async () => {
  const state = baseState({ page: 4, sort: '-role', f: { role: ['admin'] } })
  const { onStateChange } = await renderSearch({ state })

  fireEvent.change(box(), { target: { value: 'carla' } })

  await waitFor(() =>
    expect(onStateChange).toHaveBeenLastCalledWith({ ...state, q: 'carla', page: 1 }),
  )
})

it('#395 a list without search draws no search box', async () => {
  const { container } = await renderSearch({ config: memberConfig({ search: undefined }) })

  expect(container.querySelector('input')).toBeNull()
})

// Firefox draws no × in a search box: the list draws its own, for the pointer (as the browser's), and Esc clears it.
const clearX = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[aria-hidden="true"]')

it('#395 with text the box has its own × that clears it, from page 1, and keeps the focus in the box', async () => {
  const state = baseState({ q: 'ana', page: 3 })
  const { container, onStateChange } = await renderSearch({ state })

  fireEvent.click(clearX(container) as HTMLButtonElement)

  expect(onStateChange).toHaveBeenLastCalledWith({ ...state, q: '', page: 1 })
  expect(box().value).toBe('')
  expect(document.activeElement).toBe(box())
  expect(clearX(container)).toBeNull()
})

it("#395 the × stays out of the tab order and of the tree, and the browser's own × is hidden", async () => {
  const { container } = await renderSearch({ state: baseState({ q: 'ana' }) })

  expect(clearX(container)?.tabIndex).toBe(-1)
  expect(screen.queryByRole('button')).toBeNull()
  expect(box().className.split(/\s+/)).toContain('search-plain')
})

it('#395 an empty box draws no ×', async () => {
  const { container } = await renderSearch()

  expect(clearX(container)).toBeNull()
})

it('#395 Esc clears the text without reaching what is around the list; an empty box lets it through', async () => {
  const state = baseState({ q: 'ana' })
  const { onStateChange } = await renderSearch({ state })
  const outside = vi.fn()
  document.addEventListener('keydown', outside)

  fireEvent.keyDown(box(), { key: 'Escape' })
  expect(onStateChange).toHaveBeenLastCalledWith({ ...state, q: '', page: 1 })
  expect(outside).not.toHaveBeenCalled()

  fireEvent.keyDown(box(), { key: 'Escape' })
  expect(outside).toHaveBeenCalledOnce()
  document.removeEventListener('keydown', outside)
})
