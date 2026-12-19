import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { baseState, memberConfig } from '../test-support/ui/sample.test-support'
import { renderSearch } from './toolbar.test-support'

// #395, «Búsqueda de la tabla: fondo blanco (`--surface`)».
const box = () => screen.getByRole('searchbox', { name: 'Buscar miembro' }) as HTMLInputElement

it.fails("#395 the search is a labelled search box with the list's placeholder and the state's text", async () => {
  await renderSearch({ state: baseState({ q: 'ana' }) })

  expect(box().placeholder).toBe('Buscar miembro')
  expect(box().value).toBe('ana')
})

it.fails('#395 the search box has the white surface (`--surface`), not the field fill', async () => {
  await renderSearch()

  expect(box().className.split(/\s+/)).toContain('bg-surface')
})

it.fails('#395 typing sets the search and goes back to page 1, keeping sort and filters', async () => {
  const state = baseState({ page: 4, sort: '-role', f: { role: ['admin'] } })
  const { onStateChange } = await renderSearch({ state })

  fireEvent.change(box(), { target: { value: 'carla' } })

  await waitFor(() =>
    expect(onStateChange).toHaveBeenLastCalledWith({ ...state, q: 'carla', page: 1 }),
  )
})

it.fails('#395 a list without search draws no search box', async () => {
  const { container } = await renderSearch({ config: memberConfig({ search: undefined }) })

  expect(container.querySelector('input')).toBeNull()
})
