import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { History } from './history'

// Ticket #597, docs/design/components.md «History».
it('names the list and says of each entry what happened, when and who did it', () => {
  render(
    <History
      label="Últimos cambios"
      items={[
        {
          id: '1',
          text: 'Renombró la unidad',
          when: <time dateTime="2026-12-20T09:12:00Z">hoy</time>,
          by: 'Lucía',
        },
        { id: '2', text: 'Creó la unidad', when: <time dateTime="2026-12-19">ayer</time> },
      ]}
    />,
  )

  const entries = within(screen.getByRole('list', { name: 'Últimos cambios' })).getAllByRole(
    'listitem',
  )
  expect(entries.map((entry) => entry.textContent)).toEqual([
    'Renombró la unidadhoyLucía',
    'Creó la unidadayer',
  ])
  expect(entries[0]?.querySelector('time')?.dateTime).toBe('2026-12-20T09:12:00Z')
})

it('brings its own panel, so the line is never painted on the background of what holds it', () => {
  render(<History label="Últimos cambios" items={[{ id: '1', text: 'Creó', when: 'ayer' }]} />)

  expect(screen.getByRole('list').closest('[data-slot="card"]')).not.toBeNull()
})
