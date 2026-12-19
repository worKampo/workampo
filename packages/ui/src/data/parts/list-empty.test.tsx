import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { baseState, memberConfig } from '../test-support/ui/sample.test-support'
import { renderEmpty } from './parts.test-support'

// #395, «Sin resultados con un botón que dice lo que hace («Borrar filtros», «Borrar búsqueda»)».

it.fails("#395 the title is the list's «none» noun and the text its own or the default", async () => {
  await renderEmpty({ state: baseState({ q: 'zzz' }) })

  expect(screen.getByRole('heading', { name: 'Ningún miembro coincide' })).toBeTruthy()
  expect(screen.getByText('Prueba con otra búsqueda o quita los filtros.')).toBeTruthy()
})

it.fails('#395 a list gives its own text', async () => {
  await renderEmpty({
    config: memberConfig({ emptyText: 'Nadie con ese nombre.' }),
    state: baseState({ q: 'zzz' }),
  })

  expect(screen.getByText('Nadie con ese nombre.')).toBeTruthy()
})

it.fails('#395 with a search only the button says «Borrar búsqueda» and clears it, from page 1', async () => {
  const state = baseState({ q: 'zzz', page: 2 })
  const { onStateChange } = await renderEmpty({ state })

  fireEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, q: '', page: 1 })
})

it.fails('#395 with filters only it says «Borrar filtros» and clears them', async () => {
  const state = baseState({ f: { role: ['owner'] } })
  const { onStateChange } = await renderEmpty({ state })

  fireEvent.click(screen.getByRole('button', { name: 'Borrar filtros' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, f: {}, page: 1 })
})

it.fails('#395 with both it says so and clears both', async () => {
  const state = baseState({ q: 'zzz', f: { role: ['owner'] } })
  const { onStateChange } = await renderEmpty({ state })

  fireEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda y filtros' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, q: '', f: {}, page: 1 })
})

it.fails('#395 the default of a single group is not a filter: with only it there is no «Borrar filtros»', async () => {
  await renderEmpty({
    config: memberConfig({ manyGroups: true }),
    state: baseState({ q: 'zzz', f: { period: ['30d'] } }),
  })

  expect(screen.getByRole('button', { name: 'Borrar búsqueda' })).toBeTruthy()
})
