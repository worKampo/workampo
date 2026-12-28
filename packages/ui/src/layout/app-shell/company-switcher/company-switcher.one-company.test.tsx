import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { layOutText, rail } from '../test-support/_shared/fixtures.test-support'
import { CURRENT, companyButton, ROWS, renderSwitcher } from './company-switcher.test-support'

// Ticket #729: with no other company to change to, the name at the top is only a name.

afterEach(() => {
  vi.restoreAllMocks()
})

const ONE = ROWS.filter((row) => row.current)
const named = { name: new RegExp(CURRENT) }

describe.each([
  ['with one company', ONE],
  ['while it is not known how many there are', undefined],
])('%s', (_, rows) => {
  it('@id:companies-729-1 the name has no «⌄», is no control and takes no focus', async () => {
    const { container } = await renderSwitcher({ rows })

    const name = within(rail()).getByText(CURRENT)

    expect(screen.queryByRole('button', named)).toBeNull()
    expect(screen.queryByRole('link', named)).toBeNull()
    expect(name.closest('button, a, [tabindex]')).toBeNull()
    expect(container.querySelector('[data-slot="chevron"]')).toBeNull()
    fireEvent.click(name)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('@id:companies-729-1 on the rail the avatar opens nothing either, and the name is still read', async () => {
    await renderSwitcher({ rows, collapsed: true })

    expect(within(rail()).getByText(CURRENT)).toBeTruthy()
    expect(screen.queryByRole('button', named)).toBeNull()
  })

  it('@id:companies-729-1 in the side menu it unfolds nothing', async () => {
    await renderSwitcher({ rows })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
    const dialog = await screen.findByRole('dialog', { name: 'Menú' })

    fireEvent.click(within(dialog).getByText(CURRENT))

    expect(within(dialog).queryByRole('button', named)).toBeNull()
    expect(dialog.querySelector('[data-slot="chevron"]')).toBeNull()
    expect(within(dialog).queryByRole('link', named)).toBeNull()
  })
})

it('the name alone keeps its tooltip «name · role» under the pointer', async () => {
  layOutText({ cut: false })
  await renderSwitcher({ rows: ONE })

  fireEvent.pointerMove(within(rail()).getByText(CURRENT), { pointerType: 'mouse' })

  expect((await screen.findByRole('tooltip')).textContent).toBe(`${CURRENT} · Propietario`)
})

it('@id:companies-729-2 when the list arrives with two companies, the name becomes the switcher', async () => {
  const { update } = await renderSwitcher({ rows: undefined })

  update({ rows: ROWS.slice(0, 2) })

  await waitFor(() => expect(companyButton().getAttribute('aria-haspopup')).toBe('menu'))
  expect(companyButton().querySelector('[data-slot="chevron"]')).not.toBeNull()
})
