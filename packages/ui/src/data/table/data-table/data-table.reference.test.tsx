import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  MEMBERS,
  type Member,
  memberConfig,
} from '../../test-support/ui/_shared/sample.test-support'
import {
  bodyRows,
  stubScreen,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderTable } from '../_shared/table.test-support'

// Note #589: a reference row (`config.reference`, the company above its units) has the page's background, no
// hover and no pointer, and a click on it opens nothing; the other rows keep theirs.
const at = (i: number) => MEMBERS[i] as Member
const ROWS: Member[] = [
  { ...at(0), id: 'root', name: 'Raíz', parent: null },
  { ...at(1), id: 'child', name: 'Hija', parent: 'root' },
]
const config = () =>
  memberConfig({ tree: { parent: (row) => row.parent }, reference: (row) => row.id === 'root' })

afterEach(unstubScreen)

it('#589 the reference row has the page background, no hover and opens nothing', async () => {
  const onRowOpen = vi.fn()
  await renderTable({ config: config(), rows: ROWS, mode: 'tree', onRowOpen })
  const [root, child] = bodyRows()

  expect(root?.className).toContain('bg-chrome')
  expect(root?.className).not.toMatch(/hover:|cursor-pointer/)
  fireEvent.click(within(root as HTMLElement).getAllByRole('cell')[1] as HTMLElement)
  expect(onRowOpen).not.toHaveBeenCalled()
  expect(child?.className).toContain('cursor-pointer')
  expect(child?.className).not.toContain('bg-chrome')
})

it('#589 on touch the reference card has the page background and opens nothing', async () => {
  stubScreen('touch')
  const onRowOpen = vi.fn()
  await renderTable({ config: config(), rows: ROWS, mode: 'tree', onRowOpen })
  const [root, child] = screen.getAllByRole('listitem')

  expect(root?.className).toContain('bg-chrome')
  expect(root?.className).not.toContain('cursor-pointer')
  fireEvent.click(root as HTMLElement)
  expect(onRowOpen).not.toHaveBeenCalled()
  expect(child?.className).toContain('cursor-pointer')
})
