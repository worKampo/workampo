import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountBarButton } from './items/_shared/account-bar-button'
import { layOutText } from './test-support/_shared/fixtures.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('the account button of a card screen (ticket 313)', () => {
  const avatar = <span data-testid="av" aria-hidden="true" />

  it('@id:companies-313-3 shows the avatar, the name, the email and a chevron, 44 px high', () => {
    render(<AccountBarButton avatar={avatar} name="Ana Reposo" email="ana@example.test" />)

    const button = screen.getByRole('button', { name: /Ana Reposo/ })

    expect(button.textContent).toContain('Ana Reposo')
    expect(button.textContent).toContain('ana@example.test')
    expect(button.querySelector('svg')?.className.baseVal).toContain('size-4')
    expect(button.className.split(/\s+/)).toContain('h-11')
    expect(button.className.split(/\s+/)).toContain('rounded-xl')
  })

  it('@id:companies-313-3 with no name the email takes its place, once', () => {
    render(<AccountBarButton avatar={avatar} name={undefined} email="ana@example.test" />)

    const button = screen.getByRole('button', { name: 'ana@example.test' })

    expect(button.textContent).toBe('ana@example.test')
  })

  it('@id:companies-313-3 a cut email shows the name and the email whole in a tooltip, and a button that fits shows none', async () => {
    const view = render(<AccountBarButton avatar={avatar} name="Ana" email="ana@example.test" />)
    layOutText({ cut: false })
    fireEvent.focus(screen.getByRole('button', { name: /Ana/ }))
    expect(screen.queryByRole('tooltip')).toBeNull()
    view.unmount()

    layOutText({ cut: true })
    render(<AccountBarButton avatar={avatar} name="Ana" email="ana@example.test" />)
    fireEvent.focus(screen.getByRole('button', { name: /Ana/ }))

    const tooltip = await screen.findByRole('tooltip')
    expect([...tooltip.children].map((line) => line.textContent)).toEqual([
      'Ana',
      'ana@example.test',
    ])
  })

  it('@id:companies-313-3 on a phone only the avatar shows: the text is for assistive technology and the button is round and 44 px', () => {
    render(<AccountBarButton avatar={avatar} name="Ana Reposo" email="ana@example.test" />)

    const button = screen.getByRole('button', { name: /Ana Reposo/ })
    const classes = button.className.split(/\s+/)

    expect(screen.getByText('Ana Reposo').parentElement?.className).toContain('max-sm:sr-only')
    expect(button.querySelector('svg')?.className.baseVal).toContain('max-sm:hidden')
    expect(classes).toContain('max-sm:w-11')
    expect(classes).toContain('max-sm:rounded-full')
  })
})
