import { act, cleanup, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { inDays } from '../../team.page.test-support'
import { DeadlineBadge } from './deadline-badge'

const DAY_MS = 24 * 60 * 60 * 1000

beforeAll(async () => {
  await initI18n(['es-ES'])
  await i18next.loadNamespaces('team')
})
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('a page left open goes on counting, until the link expires', () => {
  render(<DeadlineBadge expiresAt={inDays(4)} />)
  expect(screen.getByText('Caduca en 4 días')).toBeTruthy()

  for (const text of ['Caduca en 3 días', 'Caduca pronto', 'Caduca pronto', 'Caducada']) {
    act(() => vi.advanceTimersByTime(DAY_MS))
    expect(screen.getByText(text)).toBeTruthy()
  }
})
