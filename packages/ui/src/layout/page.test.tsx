import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Page } from './page'
import { TitleToolsProvider } from './title/title-tools-provider'

it('Page titles its content with an h1 that follows the text direction and wraps long names', () => {
  render(<Page title="Bienvenido a Northwind">content</Page>)

  const title = screen.getByRole('heading', { level: 1, name: 'Bienvenido a Northwind' })

  expect(title.getAttribute('dir')).toBe('auto')
  expect(title.className).toContain('wrap-anywhere')
  expect(title.parentElement?.parentElement?.textContent).toContain('content')
})

// Ticket #359: the title tools of a page (more in title-tools.test.tsx).
it('@id:companies-359-1 E1 Page keeps its h1 named by the title alone with the tools beside it', () => {
  render(
    <TitleToolsProvider value={{ copy: { label: 'Copiar enlace', onCopy: () => undefined } }}>
      <Page title="Bienvenido a Northwind">content</Page>
    </TitleToolsProvider>,
  )

  expect(screen.getByRole('heading', { level: 1, name: 'Bienvenido a Northwind' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Copiar enlace' })).toBeTruthy()
})
