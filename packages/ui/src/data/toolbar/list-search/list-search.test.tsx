import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import { baseState, memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { tooltipOf } from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderSearch } from '../_shared/toolbar.test-support'
import { ListSearch } from './list-search'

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

// Firefox draws no × in a search box: the list draws its own, a button named «Vaciar búsqueda», and Esc clears it.
const clearX = () => screen.queryByRole('button', { name: 'Vaciar búsqueda' })

it('#395 with text the box has its own × that clears it, from page 1, and keeps the focus in the box', async () => {
  const state = baseState({ q: 'ana', page: 3 })
  const { onStateChange } = await renderSearch({ state })

  fireEvent.click(clearX() as HTMLButtonElement)

  expect(onStateChange).toHaveBeenLastCalledWith({ ...state, q: '', page: 1 })
  expect(box().value).toBe('')
  expect(document.activeElement).toBe(box())
  expect(clearX()).toBeNull()
})

it("#395 the × is a button in the tab order with its tooltip, and the browser's own × is hidden", async () => {
  await renderSearch({ state: baseState({ q: 'ana' }) })

  const button = clearX() as HTMLButtonElement
  expect(button.tabIndex).toBe(0)
  expect(button.hasAttribute('aria-hidden')).toBe(false)
  expect(await tooltipOf(button)).toBe('Vaciar búsqueda')
  expect(box().className.split(/\s+/)).toContain('search-plain')
})

it('#395 an empty box draws no ×', async () => {
  await renderSearch()

  expect(clearX()).toBeNull()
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

it('#395 a search changed from elsewhere (the URL) shows even while the box has the focus', async () => {
  const props = { config: memberConfig(), onStateChange: vi.fn(), labels: LABELS }
  const { rerender } = render(<ListSearch {...props} state={baseState({ q: 'ana' })} />)
  box().focus()

  rerender(<ListSearch {...props} state={baseState({ q: 'carla' })} />)

  expect(box().value).toBe('carla')
})

it('#395 the page giving back what the box sent, even late, leaves the typing as it is', async () => {
  const props = { config: memberConfig(), onStateChange: vi.fn(), labels: LABELS }
  const { rerender } = render(<ListSearch {...props} state={baseState()} />)
  box().focus()
  fireEvent.change(box(), { target: { value: 'c' } })
  fireEvent.change(box(), { target: { value: 'ca' } })

  rerender(<ListSearch {...props} state={baseState({ q: 'c' })} />)
  expect(box().value).toBe('ca')
  rerender(<ListSearch {...props} state={baseState({ q: 'ca' })} />)

  expect(box().value).toBe('ca')
})
