import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { LABELS } from '../test-support/_shared/labels.test-support'
import { baseState, memberConfig, page } from '../test-support/ui/_shared/sample.test-support'
import { renderList } from '../toolbar/_shared/toolbar.test-support'
import { DataList } from './data-list'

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

it('#462 while another order loads, the rows of before stay, marked as busy', async () => {
  const { container } = await renderList({ config: byCursor, busy: true })

  expect(container.querySelector('[aria-busy="true"]')?.contains(screen.getByRole('table'))).toBe(
    true,
  )
})

it('#462 reaching further and finding nothing puts the focus on what says so', async () => {
  const list = (data: ReturnType<typeof page> | undefined, none: string) => (
    <DataList
      config={{
        ...memberConfig(),
        noun: { one: 'cambio', many: 'cambios', none },
        pager: {
          more: true,
          ...(data && none === '30' && { end: { text: '', action: { label: 'Ampliar', act } } }),
        },
      }}
      state={baseState()}
      onStateChange={() => {}}
      labels={LABELS}
      data={data}
    />
  )
  const nothing = page({ items: [], total: 0 })
  const { rerender } = render(list(nothing, '30'))
  screen.getByRole('button', { name: 'Ampliar' }).focus()

  rerender(list(undefined, '90'))
  rerender(list(nothing, '90'))

  expect(document.activeElement).toBe(screen.getByRole('region', { name: '90' }))
})

it('#462 a list that fills again under its own button keeps the focus inside', async () => {
  function Page() {
    const [wide, setWide] = useState(false)
    const end = { text: '', action: { label: 'Ampliar a 90 días', act: () => setWide(true) } }

    return (
      <DataList
        config={{ ...memberConfig(), pager: { more: true, end } }}
        state={baseState()}
        onStateChange={() => {}}
        labels={LABELS}
        data={wide ? page() : page({ items: [], total: 0 })}
      />
    )
  }
  render(<Page />)

  const widen = screen.getByRole('button', { name: 'Ampliar a 90 días' })
  widen.focus()
  fireEvent.click(widen)

  expect(document.activeElement).not.toBe(document.body)
  expect(document.activeElement?.contains(screen.getByRole('table'))).toBe(true)
})
