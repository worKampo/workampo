import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Skeleton, SkeletonBlock, SkeletonList, SkeletonPage } from './skeleton'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('draws its blocks at once when whoever shows it already waited', () => {
  render(
    <Skeleton label="Cargando" delayed={false}>
      <SkeletonBlock className="h-4 w-20" />
    </Skeleton>,
  )

  expect(document.querySelector('[data-slot="skeleton"]')).toBeTruthy()
})

it('the list and page shapes are one busy region each, with no text of their own', () => {
  for (const shape of [
    <SkeletonList key="table" label="Cargando" delayed={false} />,
    <SkeletonList key="tree" shape="tree" label="Cargando" delayed={false} />,
    <SkeletonPage key="page" label="Cargando" delayed={false} />,
  ]) {
    render(shape)
    const region = screen.getByRole('status', { name: 'Cargando' })
    expect(region.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(1)
    expect(region.textContent).toBe('')
    cleanup()
  }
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
