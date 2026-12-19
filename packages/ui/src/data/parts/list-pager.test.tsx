import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState, memberConfig } from '../test-support/ui/sample.test-support'
import { stubScreen, tooltipOf, unstubScreen } from '../test-support/ui/sample-screen.test-support'
import { renderPager } from './parts.test-support'

afterEach(unstubScreen)

// #395, «Tamaño de página 25, 50 o 100» and components.md «Pager»: the count, the size, the numbered pages; on touch
// «Página 2 de 5» and two arrows.
const nav = () => screen.getByRole('navigation', { name: 'Paginación' })
const live = () => nav().querySelector('[aria-live="polite"]')?.textContent

it.fails('#395 the range and the total in an aria-live region: «1–25 de 120»', async () => {
  await renderPager()

  expect(live()).toBe('1–25 de 120')
})

it.fails('#395 the range follows the page', async () => {
  await renderPager({ state: baseState({ pageSize: 25, page: 2 }) })

  expect(live()).toBe('26–50 de 120')
})

it.fails('#395 the size is 25, 50 or 100, «Filas: 50», and the current one is selected', async () => {
  await renderPager({ state: baseState({ pageSize: 50 }) })

  const select = within(nav()).getByRole('combobox', {
    name: 'Filas por página',
  }) as HTMLSelectElement
  expect([...select.options].map((option) => option.textContent)).toEqual([
    'Filas: 25',
    'Filas: 50',
    'Filas: 100',
  ])
  expect(select.value).toBe('50')
})

it.fails('#395 a new size goes back to page 1', async () => {
  const state = baseState({ pageSize: 25, page: 3 })
  const { onStateChange } = await renderPager({ state })

  fireEvent.change(within(nav()).getByRole('combobox'), { target: { value: '100' } })

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, pageSize: 100, page: 1 })
})

it.fails('#395 the pages are numbered, the current one is aria-current, and a click goes to that page', async () => {
  const { onStateChange } = await renderPager({ state: baseState({ pageSize: 25, page: 1 }) })

  expect(within(nav()).getByRole('button', { name: 'Página 1' }).getAttribute('aria-current')).toBe(
    'page',
  )
  expect(within(nav()).getByRole('button', { name: 'Página 2' }).hasAttribute('aria-current')).toBe(
    false,
  )
  fireEvent.click(within(nav()).getByRole('button', { name: 'Página 2' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ pageSize: 25, page: 2 }))
})

it.fails('#395 previous is disabled on the first page and next on the last', async () => {
  const { onStateChange } = await renderPager({ state: baseState({ pageSize: 25, page: 1 }) })
  const previous = within(nav()).getByRole('button', { name: 'Página anterior' })

  fireEvent.click(previous)

  expect(previous.getAttribute('aria-disabled')).toBe('true')
  expect(onStateChange).not.toHaveBeenCalled()
})

it.fails('#395 next goes one page on, previous one back', async () => {
  const { onStateChange } = await renderPager({ state: baseState({ pageSize: 25, page: 2 }) })

  fireEvent.click(within(nav()).getByRole('button', { name: 'Página siguiente' }))
  fireEvent.click(within(nav()).getByRole('button', { name: 'Página anterior' }))

  expect(onStateChange.mock.calls.map(([next]) => next.page)).toEqual([3, 1])
})

it.fails('#395 the last page has next disabled', async () => {
  await renderPager({ state: baseState({ pageSize: 25, page: 5 }) })

  expect(
    within(nav()).getByRole('button', { name: 'Página siguiente' }).getAttribute('aria-disabled'),
  ).toBe('true')
  expect(live()).toBe('101–120 de 120')
})

it.fails('#395 the arrows are icon only with a tooltip', async () => {
  await renderPager({ state: baseState({ pageSize: 25, page: 2 }) })
  const next = within(nav()).getByRole('button', { name: 'Página siguiente' })

  expect(next.textContent).toBe('')
  expect(await tooltipOf(next)).toBe('Página siguiente')
}, 15_000)

it.fails('#395 with up to 25 rows there is one page: only the count, «20 miembros»', async () => {
  await renderPager({ total: 20 })

  expect(screen.getByText('20 miembros')).toBeTruthy()
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()
})

it.fails('#395 one row says «1 miembro»', async () => {
  await renderPager({ total: 1 })

  expect(screen.getByText('1 miembro')).toBeTruthy()
})

it.fails('#395 the pages show past 25 rows, so the size can always be changed back (26 rows, size 100)', async () => {
  await renderPager({ total: 26, state: baseState({ pageSize: 100 }) })

  expect(within(nav()).getByRole('combobox', { name: 'Filas por página' })).toBeTruthy()
  expect(live()).toBe('1–26 de 26')
})

it.fails('#395 `countText` replaces the count when the noun is not enough', async () => {
  const config = memberConfig({ countText: (n) => `${n} cambios en los últimos 30 días` })
  await renderPager({ total: 13, config })

  expect(screen.getByText('13 cambios en los últimos 30 días')).toBeTruthy()
})

it.fails('#395 on touch it says «Página 2 de 5» and has the two arrows, no size and no numbers', async () => {
  stubScreen('touch')
  await renderPager({ state: baseState({ pageSize: 25, page: 2 }) })

  expect(screen.getByText('Página 2 de 5')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Página anterior' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeTruthy()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Página 3' })).toBeNull()
})

it.fails('#395 on touch the arrows go to the neighbour page', async () => {
  stubScreen('touch')
  const { onStateChange } = await renderPager({ state: baseState({ pageSize: 25, page: 2 }) })

  fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ pageSize: 25, page: 3 }))
})
