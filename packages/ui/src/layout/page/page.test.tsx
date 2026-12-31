import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { TitleToolsProvider } from '../title-tools/title-tools.provider'
import { Page } from './page'

it('Page titles its content with an h1 that follows the text direction and wraps long names', () => {
  render(<Page title="Hola, Ana">content</Page>)

  const title = screen.getByRole('heading', { level: 1, name: 'Hola, Ana' })

  expect(title.getAttribute('dir')).toBe('auto')
  expect(title.className).toContain('wrap-anywhere')
  expect(title.parentElement?.parentElement?.textContent).toContain('content')
})

// Ticket #359: the title tools of a page (more in title-tools.test.tsx).
it('@id:companies-359-1 E1 Page keeps its h1 named by the title alone with the tools beside it', () => {
  render(
    <TitleToolsProvider value={{ copy: { label: 'Copiar enlace', onCopy: () => undefined } }}>
      <Page title="Hola, Ana">content</Page>
    </TitleToolsProvider>,
  )

  expect(screen.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Copiar enlace' })).toBeTruthy()
})

// Ticket #73: the page head, with the actions at the end of the title's row.
it('Page puts the meta line under the title and the actions in the title row, never under it when asked', () => {
  render(
    <Page
      title="Estructura"
      meta="3 unidades"
      actions={<button type="button">Nueva</button>}
      actionsStay
    >
      content
    </Page>,
  )

  const head = document.querySelector('[data-slot="page-head"]')
  expect(head?.className).toContain('flex-nowrap')
  expect(head?.textContent).toContain('3 unidades')
  expect(head?.contains(screen.getByRole('button', { name: 'Nueva' }))).toBe(true)
  expect(head?.contains(screen.getByRole('heading', { level: 1, name: 'Estructura' }))).toBe(true)
})

it('Page lets the actions wrap onto their own row by default', () => {
  render(
    <Page title="Estructura" actions={<button type="button">Nueva</button>}>
      content
    </Page>,
  )

  const head = document.querySelector('[data-slot="page-head"]')?.className ?? ''
  expect(head).toContain('flex-wrap')
  // On touch the actions go under the title.
  expect(head).toContain('pointer-coarse:flex-col')
})

it('a home says the day over its title and the role under it', () => {
  render(
    <Page over="Lunes, 14 de diciembre" title="Hola, Ana" under={<a href="/roles">Propietario</a>}>
      content
    </Page>,
  )

  const head = document.querySelector('[data-slot="page-head"]')
  expect(head?.textContent).toBe('Lunes, 14 de diciembreHola, AnaPropietario')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hola, Ana')
})
