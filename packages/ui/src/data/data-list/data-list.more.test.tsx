import { fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { memberConfig, page } from '../test-support/ui/_shared/sample.test-support'
import { renderList } from '../toolbar/_shared/toolbar.test-support'

// Ticket #462: a list read by cursor, «Cargar más» in place of the numbered pages.
const act = vi.fn<() => void>()
const byCursor = {
  ...memberConfig(),
  pager: {
    more: true as const,
    end: { text: 'No hay más', action: { label: 'Ampliar a 90 días', act } },
  },
}

it('#462 the bar counts the rows loaded and takes the place of the pages', async () => {
  const onLoad = vi.fn<() => void>()
  await renderList({ config: byCursor, loadMore: { hasMore: true, loading: false, onLoad } })

  expect(screen.getByText('6 miembros')).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: 'Paginación' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
  expect(onLoad).toHaveBeenCalledOnce()
})

it('#462 with no rows the empty list offers to reach further, and has no bar', async () => {
  await renderList({ config: byCursor, data: page({ items: [], total: 0 }) })

  expect(screen.queryByRole('navigation')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Ampliar a 90 días' }))
  expect(act).toHaveBeenCalledOnce()
})
