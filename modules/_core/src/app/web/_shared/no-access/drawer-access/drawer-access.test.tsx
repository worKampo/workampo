import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../i18n/i18n'
import { DrawerAccess } from './drawer-access'

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

describe('the access block inside a drawer', () => {
  it('@id:companies-103-5 a record outside the branch shows the 404 inside, never the 403', () => {
    render(
      <section aria-label="Ficha">
        <DrawerAccess kind="not_found" place="Sede Sur" />
      </section>,
    )

    const drawer = screen.getByRole('region', { name: 'Ficha' })
    expect(within(drawer).getByRole('heading', { level: 2 }).textContent).toBe(
      'Esto no existe en Sede Sur',
    )
    expect(drawer.textContent).toContain(
      'Puede que se haya borrado o que el enlace esté mal copiado.',
    )
    expect(within(drawer).getByText('Error 404')).toBeTruthy()
    expect(drawer.textContent).not.toContain('403')
    expect(drawer.textContent).not.toContain('acceso')
  })

  it('a record the person may see but not use shows the 403 inside, with the title as h2 and no focus move', () => {
    render(<DrawerAccess kind="forbidden" place="Sede Norte" />)

    const title = screen.getByRole('heading', { level: 2, name: 'No tienes acceso a esto' })
    expect(screen.getByText('Error 403')).toBeTruthy()
    expect(document.body.textContent).toContain('Tu acceso en Sede Norte no incluye esto.')
    expect(document.activeElement).not.toBe(title)
  })
})
