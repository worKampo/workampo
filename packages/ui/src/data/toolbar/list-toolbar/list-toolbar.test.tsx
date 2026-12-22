import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState, memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { stubScreen, unstubScreen } from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderToolbar } from '../_shared/toolbar.test-support'

afterEach(unstubScreen)

// #395, «Controles pegados a la tabla»: the toolbar is the search, the modes, the filters button and the «…», in that order.
const MODES = {
  label: 'Vista',
  items: [
    { id: 'tree', label: 'Árbol' },
    { id: 'table', label: 'Tabla' },
  ],
}
const follows = (a: HTMLElement, b: HTMLElement) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

it('#395 search, then filters, then the table menu', async () => {
  await renderToolbar()

  const search = screen.getByRole('searchbox', { name: 'Buscar miembro' })
  const filters = screen.getByRole('button', { name: 'Filtros' })
  const menu = screen.getByRole('button', { name: 'Opciones de la tabla' })
  expect(follows(search, filters)).toBe(true)
  expect(follows(filters, menu)).toBe(true)
})

it('#395 a list without search or filters leaves those parts out, nothing else', async () => {
  await renderToolbar({ config: memberConfig({ search: undefined, filters: undefined }) })

  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Filtros' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Opciones de la tabla' })).toBeTruthy()
})

it('#395 modes are a radiogroup next to the search, the chosen one checked (the first by default)', async () => {
  await renderToolbar({ config: memberConfig({ modes: MODES }) })

  const group = screen.getByRole('radiogroup', { name: 'Vista' })
  expect(group).toBeTruthy()
  expect(screen.getByRole('radio', { name: 'Árbol' }).getAttribute('aria-checked')).toBe('true')
  expect(screen.getByRole('radio', { name: 'Tabla' }).getAttribute('aria-checked')).toBe('false')
  expect(follows(screen.getByRole('searchbox'), group)).toBe(true)
})

it('#395 the chosen mode follows the `mode` prop, and a click reports the other', async () => {
  const { onModeChange } = await renderToolbar({
    config: memberConfig({ modes: MODES }),
    mode: 'table',
  })
  expect(screen.getByRole('radio', { name: 'Tabla' }).getAttribute('aria-checked')).toBe('true')

  fireEvent.click(screen.getByRole('radio', { name: 'Árbol' }))

  expect(onModeChange).toHaveBeenCalledExactlyOnceWith('tree')
})

it('#395 switching mode keeps the search and the filters: it changes no state', async () => {
  const { onStateChange } = await renderToolbar({
    config: memberConfig({ modes: MODES }),
    state: baseState({ q: 'ana', f: { role: ['admin'] } }),
  })

  fireEvent.click(screen.getByRole('radio', { name: 'Tabla' }))

  expect(onStateChange).not.toHaveBeenCalled()
})

it('#395 the toolbar is the same on touch: search, filters, menu', async () => {
  stubScreen('touch')
  await renderToolbar()

  expect(screen.getByRole('searchbox')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Filtros' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Opciones de la tabla' })).toBeTruthy()
})

it('#395 on touch the tree (the first mode here) offers no sort, so a «…» with only the sort is left out', async () => {
  stubScreen('touch')
  const config = memberConfig({ modes: MODES, tree: { parent: (row) => row.parent } })
  const { unmount } = await renderToolbar({ config })

  expect(screen.queryByRole('button', { name: 'Opciones de la tabla' })).toBeNull()
  unmount()

  await renderToolbar({ config, mode: 'table' })
  expect(screen.getByRole('button', { name: 'Opciones de la tabla' })).toBeTruthy()
})
