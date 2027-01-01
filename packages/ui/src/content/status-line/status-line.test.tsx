import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StatusLine } from './status-line'

afterEach(cleanup)

it('a line that leads somewhere is a button', () => {
  const onPress = vi.fn()
  render(
    <StatusLine tone="info" onPress={onPress}>
      2 steps left
    </StatusLine>,
  )

  fireEvent.click(screen.getByRole('button', { name: '2 steps left' }))

  expect(onPress).toHaveBeenCalledOnce()
})

it('a line that only says how things are is text', () => {
  render(<StatusLine tone="positive">All in order</StatusLine>)

  expect(screen.getByText('All in order')).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
})
