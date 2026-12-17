import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RecentItem } from './recent/recent-item'
import { RecentSection } from './recent/recent-section'
import { precedes, rail } from './test-support/fixtures.test-support'
import { renderShell } from './test-support/render.test-support'

// Ticket #448: «Recientes» in the foot, above the account.

const icon = <svg aria-hidden="true" />
const stay = (event: { preventDefault: () => void }) => event.preventDefault()
const recent = (
  <RecentSection label="Recientes">
    <RecentItem href="/c/northwind/equipo" icon={icon} label="Equipo" onClick={stay} />
    <RecentItem href="/c/northwind/estructura" icon={icon} label="Estructura" onClick={stay} />
  </RecentSection>
)

it('@id:companies-448-1 the sidebar shows «Recientes» above the account, with a link per page', async () => {
  renderShell({ recent })
  const block = within(rail()).getByRole('region', { name: 'Recientes' })

  expect(
    within(block)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Equipo', 'Estructura'])
  expect(within(block).getByRole('link', { name: 'Estructura' }).getAttribute('href')).toBe(
    '/c/northwind/estructura',
  )
  expect(precedes(block, within(rail()).getByRole('button', { name: 'Ana' }))).toBe(true)
})

it('@id:companies-448-1 with no page yet the block is not drawn', async () => {
  renderShell({ recent: <RecentSection label="Recientes">{[]}</RecentSection> })

  expect(screen.queryByText('Recientes')).toBeNull()
})

it('@id:companies-448-1 with no block given the foot holds only the account', async () => {
  renderShell()

  expect(screen.queryByText('Recientes')).toBeNull()
})

it('@id:companies-448-1 on the rail the block is not drawn', async () => {
  renderShell({ recent, collapsed: true })

  expect(screen.queryByText('Recientes')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Equipo' })).toBeNull()
})

it('the side menu has it in its foot, above the account, in 44 px rows, and choosing a page closes the menu', async () => {
  renderShell({ recent })
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const block = within(dialog).getByRole('region', { name: 'Recientes' })
  const row = within(block).getByRole('link', { name: 'Equipo' })

  expect(row.className.split(/\s+/)).toContain('h-11')
  expect(block.className.split(/\s+/)).not.toContain('gap-0.5')
  expect(precedes(block, within(dialog).getByRole('button', { name: 'Ana' }))).toBe(true)

  fireEvent.click(row)

  expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull()
})

it('@id:companies-448-1 a long name is cut and its icon never shrinks', async () => {
  renderShell({
    recent: (
      <RecentSection label="Recientes">
        <RecentItem href="/x" icon={icon} label={'Muy largo '.repeat(20)} onClick={stay} />
      </RecentSection>
    ),
  })
  const row = within(rail()).getByRole('region', { name: 'Recientes' }).querySelector('a')

  expect(row?.lastElementChild?.className).toContain('truncate')
  expect(row?.firstElementChild?.className).toContain('shrink-0')
})
