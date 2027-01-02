import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { renderList } from '../../toolbar/_shared/toolbar.test-support'

// Ticket #336: a short list, as a record's: the first rows and «Ver N más» in place.
const short = (limit = 2) => memberConfig({ main: false, limit, filters: undefined })
const cards = () => screen.getAllByRole('listitem')

it('#336 shows the first rows as cards, with how many more there are and no pager', async () => {
  await renderList({ config: short() })

  expect(cards()).toHaveLength(2)
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getByRole('button', { name: 'Ver 4 más' })).toBeTruthy()
  expect(screen.queryByText('6 miembros')).toBeNull()
})

it('#336 «Ver N más» shows the rest in place and takes the focus to the first that appears', async () => {
  await renderList({ config: short() })

  fireEvent.click(screen.getByRole('button', { name: 'Ver 4 más' }))

  expect(cards()).toHaveLength(6)
  expect(screen.queryByRole('button', { name: /^Ver/ })).toBeNull()
  expect(document.activeElement).toBe(cards()[2])
})

it('#336 the search looks in every row, also in the ones not shown', async () => {
  await renderList({ config: short() })

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'elena' } })

  expect(await screen.findByText('Tarjeta de Elena Soto')).toBeTruthy()
  expect(cards()).toHaveLength(1)
})

it('#336 a list with no more rows than its limit has no button', async () => {
  await renderList({ config: short(6) })

  expect(screen.queryByRole('button', { name: /^Ver/ })).toBeNull()
})
