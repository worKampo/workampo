import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MEMBERS } from '../../test-support/ui/_shared/sample.test-support'
import { renderTable } from '../_shared/table.test-support'

it('#596 the row whose record is open stays marked, and only it', async () => {
  const { update } = await renderTable({ openId: MEMBERS[1]?.id })
  const current = () =>
    screen.getAllByRole('row').filter((row) => row.getAttribute('aria-current') === 'true')

  expect(current()).toHaveLength(1)
  expect(current()[0]?.className).toContain('bg-muted')

  update({ openId: undefined })
  expect(current()).toHaveLength(0)
})
