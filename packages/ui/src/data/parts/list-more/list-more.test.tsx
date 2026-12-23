import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { baseState, memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { stubScreen, unstubScreen } from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderMore } from '../_shared/parts.test-support'

afterEach(unstubScreen)

// Ticket #462, components.md «Pager»: the bar of a list read by cursor, with no total.
const nav = () => screen.getByRole('navigation', { name: 'Cargar más' })
const live = () => nav().querySelector('[aria-live="polite"]')?.textContent
const button = () => within(nav()).queryByRole('button', { name: 'Cargar más' })

const DONE = { hasMore: false, loading: false, onLoad: () => undefined }
const endingWith = (act: () => void) => ({
  ...memberConfig(),
  pager: {
    more: true as const,
    end: {
      text: 'No hay más miembros en los últimos 30 días',
      action: { label: 'Ampliar a 90 días', act },
    },
  },
})

it('#462 the rows loaded and what they cover, in an aria-live region, never a total', async () => {
  await renderMore()

  expect(live()).toBe('50 miembros · últimos 30 días')
})

it('#462 one row is singular, and without a tail the count goes alone', async () => {
  await renderMore({ loaded: 1, config: { ...memberConfig(), pager: { more: true } } })

  expect(live()).toBe('1 miembro')
})

it('#462 «Cargar más» asks for the next rows', async () => {
  const { onLoad, onStateChange } = await renderMore()

  fireEvent.click(within(nav()).getByRole('button', { name: 'Cargar más' }))

  expect(onLoad).toHaveBeenCalledOnce()
  expect(onStateChange).not.toHaveBeenCalled()
})

it('#462 while it loads it says so, is busy and does not ask twice', async () => {
  const onLoad = vi.fn<() => void>()
  await renderMore({ loadMore: { hasMore: true, loading: true, onLoad } })

  const busy = within(nav()).getByRole('button', { name: 'Cargando…' })
  fireEvent.click(busy)

  expect(busy.getAttribute('aria-busy')).toBe('true')
  expect(onLoad).not.toHaveBeenCalled()
})

it('#462 the rows of each load are 25, 50 or 100, and a new size starts again', async () => {
  const { onStateChange } = await renderMore()

  const select = within(nav()).getByRole('combobox', { name: 'Filas por carga' })
  fireEvent.change(select, { target: { value: '100' } })

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ pageSize: 100 }))
})

it('#462 on touch there is no size, only the count and the button', async () => {
  stubScreen('touch')
  await renderMore()

  expect(within(nav()).queryByRole('combobox')).toBeNull()
  expect(button()).toBeTruthy()
})

it('#462 with nothing left it says so and offers to reach further', async () => {
  const act = vi.fn<() => void>()
  await renderMore({ config: endingWith(act), loadMore: DONE })

  expect(button()).toBeNull()
  expect(nav().textContent).toContain('No hay más miembros en los últimos 30 días')
  fireEvent.click(within(nav()).getByRole('button', { name: 'Ampliar a 90 días' }))
  expect(act).toHaveBeenCalledOnce()
})

it('#462 without an end of its own, nothing left is «No hay más» and no button', async () => {
  await renderMore({ loadMore: DONE })

  expect(nav().textContent).toContain('No hay más')
  expect(within(nav()).queryByRole('button')).toBeNull()
})

it('#462 the last load leaves the focus on the text of the end, not on the page', async () => {
  const { update } = await renderMore()
  const more = within(nav()).getByRole('button', { name: 'Cargar más' })
  more.focus()
  fireEvent.click(more)

  update({ loaded: 60, loadMore: DONE })

  expect(document.activeElement?.textContent).toBe('No hay más')
})

it('#462 reaching further takes its button away: the focus goes to «Cargar más», and to the end if nothing came', async () => {
  const { update } = await renderMore({ config: endingWith(() => undefined), loadMore: DONE })
  const further = within(nav()).getByRole('button', { name: 'Ampliar a 90 días' })
  further.focus()
  fireEvent.click(further)

  update({ loadMore: { hasMore: true, loading: true, onLoad: () => undefined } })
  expect(document.activeElement?.textContent).toBe('Cargando…')
  update({ config: { ...memberConfig(), pager: { more: true } }, loadMore: DONE })

  expect(document.activeElement?.textContent).toBe('No hay más')
})

it('#462 no rows, no bar', async () => {
  await renderMore({ loaded: 0, loadMore: DONE })

  expect(screen.queryByRole('navigation')).toBeNull()
})
