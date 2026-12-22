import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { precedes, rail } from '../test-support/_shared/fixtures.test-support'
import { renderShell } from '../test-support/_shared/render.test-support'
import { RecentSection } from './recent-section'

// Tickets #448 and #529: «Recientes» in the foot, above the account, with the form and the fold of a section.

const icon = <svg aria-hidden="true" />
const stay = (event: { preventDefault: () => void }) => event.preventDefault()
const pages = [
  { href: '/c/northwind/equipo', label: 'Equipo', onClick: stay },
  { href: '/c/northwind/estructura', label: 'Estructura', onClick: stay },
]
const recent = (props: { open?: boolean; onOpenChange?: (open: boolean) => void } = {}) => (
  <RecentSection label="Recientes" icon={icon} options={pages} {...props} />
)
const header = () => screen.getByRole('button', { name: 'Recientes' })

it('@id:companies-448-1 the sidebar shows «Recientes» above the account, open, with a link per page', async () => {
  renderShell({ recent: recent() })
  const block = within(rail())

  expect(block.getByRole('button', { name: 'Recientes' }).getAttribute('aria-expanded')).toBe(
    'true',
  )
  expect(block.getAllByRole('link').map((link) => link.textContent)).toEqual(
    expect.arrayContaining(['Equipo', 'Estructura']),
  )
  expect(block.getByRole('link', { name: 'Estructura' }).getAttribute('href')).toBe(
    '/c/northwind/estructura',
  )
  expect(precedes(header(), block.getByRole('button', { name: 'Ana' }))).toBe(true)
})

it('«Recientes» is a row with its icon and its arrow, and the pages below have no icon', async () => {
  renderShell({ recent: recent() })
  const row = within(rail()).getByRole('link', { name: 'Equipo' })

  expect(header().firstElementChild?.querySelector('svg')).not.toBeNull()
  expect(header().querySelectorAll('svg').length).toBeGreaterThanOrEqual(2)
  expect(row.querySelector('svg')).toBeNull()
})

it('a click folds it and unfolds it, and tells the person’s decision', async () => {
  const decided: boolean[] = []
  renderShell({ recent: recent({ open: true, onOpenChange: (open) => decided.push(open) }) })

  fireEvent.click(header())

  expect(decided).toEqual([false])
})

it('closed by the person it stays closed, and a click asks to open it', async () => {
  const decided: boolean[] = []
  renderShell({ recent: recent({ open: false, onOpenChange: (open) => decided.push(open) }) })

  expect(header().getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(header())

  expect(decided).toEqual([true])
})

it('@id:companies-448-1 with no page yet the block is not drawn', async () => {
  renderShell({ recent: <RecentSection label="Recientes" icon={icon} options={[]} /> })

  expect(screen.queryByText('Recientes')).toBeNull()
  // No empty wrapper left in the foot either: its padding would show as air above the account.
  const empties = rail().querySelectorAll('div:empty').length
  cleanup()
  renderShell()
  expect(empties).toBe(rail().querySelectorAll('div:empty').length)
})

it('@id:companies-448-1 with no block given the foot holds only the account', async () => {
  renderShell()

  expect(screen.queryByText('Recientes')).toBeNull()
})

it('@id:companies-448-1 on the rail the block is not drawn', async () => {
  renderShell({ recent: recent(), collapsed: true })

  expect(screen.queryByText('Recientes')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Equipo' })).toBeNull()
})

it('the side menu has it in its foot, above the account, in 44 px rows, and choosing a page closes the menu', async () => {
  renderShell({ recent: recent() })
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const row = within(dialog).getByRole('link', { name: 'Equipo' })

  expect(row.className.split(/\s+/)).toContain('h-11')
  expect(
    precedes(
      within(dialog).getByRole('button', { name: 'Recientes' }),
      within(dialog).getByRole('button', { name: 'Ana' }),
    ),
  ).toBe(true)

  fireEvent.click(row)

  expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull()
})

it('@id:companies-448-1 a long name is cut', async () => {
  renderShell({
    recent: (
      <RecentSection
        label="Recientes"
        icon={icon}
        options={[{ href: '/x', label: 'Muy largo '.repeat(20), onClick: stay }]}
      />
    ),
  })
  const row = within(rail()).getByRole('link', { name: /Muy largo/ })

  expect(row.lastElementChild?.className).toContain('truncate')
})
