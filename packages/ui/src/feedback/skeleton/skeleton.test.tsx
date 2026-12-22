import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Skeleton, SkeletonBlock } from './skeleton'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('is a busy region that draws its blocks only after about 300 ms', () => {
  vi.useFakeTimers()
  render(
    <Skeleton label="Cargando">
      <SkeletonBlock className="h-4 w-20" />
    </Skeleton>,
  )

  const region = screen.getByRole('status', { name: 'Cargando' })
  expect(region.getAttribute('aria-busy')).toBe('true')
  expect(document.querySelector('[data-slot="skeleton"]')).toBeNull()

  act(() => {
    vi.advanceTimersByTime(300)
  })
  expect(document.querySelector('[data-slot="skeleton"]')).toBeTruthy()
})
