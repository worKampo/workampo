import { render, screen } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { expect, it } from 'vitest'
import { Page } from './page'

it('Page titles its content with an h1 that follows the text direction and wraps long names', () => {
  render(<Page title="Bienvenido a Northwind">content</Page>)

  const title = screen.getByRole('heading', { level: 1, name: 'Bienvenido a Northwind' })

  expect(title.getAttribute('dir')).toBe('auto')
  expect(title.className).toContain('wrap-anywhere')
  expect(title.parentElement?.textContent).toContain('content')
})

// Ticket #359: the title tools of a page (more in title-tools.test.tsx). TitleToolsProvider does not exist yet.
it.fails('@id:companies-359-1 E1 Page keeps its h1 named by the title alone with the tools beside it', async () => {
  const layout = await import('./layout')
  const Provider = (layout as Record<string, unknown>).TitleToolsProvider as ComponentType<{
    value: { copy: { label: string; onCopy: () => void } }
    children: ReactNode
  }>

  render(
    <Provider value={{ copy: { label: 'Copiar enlace', onCopy: () => undefined } }}>
      <Page title="Bienvenido a Northwind">content</Page>
    </Provider>,
  )

  expect(screen.getByRole('heading', { level: 1, name: 'Bienvenido a Northwind' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Copiar enlace' })).toBeTruthy()
})
