import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { SystemPage } from './system-page'

// docs/design/components.md, "System page".
async function renderNotFound(reference?: ReactNode) {
  render(
    <SystemPage
      title="Página no encontrada"
      body="La dirección puede estar mal escrita o la página se ha movido."
      code="Error 404"
      reference={reference}
      actions={<a href="/">Ir al inicio</a>}
    />,
  )

  return {
    heading: screen.getByRole('heading', { level: 1, name: 'Página no encontrada' }),
    main: screen.getByRole('main'),
  }
}

describe('SystemPage', () => {
  it('E1 the card has the title, the text, the code as a meta line and the action', async () => {
    const { main } = await renderNotFound()

    expect(main.textContent).toContain(
      'La dirección puede estar mal escrita o la página se ha movido.',
    )
    expect(screen.getByText('Error 404')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe('/')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('@id:companies-280-3 the bar (banner) has the logo and nothing at its right, and the page has a footer, outside the card', async () => {
    const { main } = await renderNotFound()

    const banner = screen.getByRole('banner')
    expect(banner.textContent).toBe('worKampo')
    expect(within(banner).queryByRole('combobox')).toBeNull()
    expect(within(banner).queryByRole('button')).toBeNull()
    expect(main.contains(banner)).toBe(false)
    const footer = screen.getByRole('contentinfo')
    expect(main.contains(footer)).toBe(false)
    expect(banner.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // The logo is not inside the card.
    expect(document.querySelector('[data-slot="card"]')?.textContent).not.toContain('worKampo')
  })

  it('@id:companies-280-3 a decorative status icon sits before the title, which stays the only h1', async () => {
    const { heading } = await renderNotFound()

    const icon = heading.parentElement?.querySelector('svg')
    expect(icon).toBeTruthy()
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.getAttribute('role')).toBeNull()
    expect(icon?.getAttribute('class')).toContain('size-5')
    expect(icon?.getAttribute('stroke-width')).toBe('1.75')
    expect(icon?.getAttribute('fill')).toBe('none')
    expect(icon?.querySelector('path')).toBeTruthy()
    expect(icon?.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    // The title says what happened: the icon adds no text to it.
    expect(heading.textContent).toBe('Página no encontrada')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('@id:companies-280-3 no language nor account anywhere, and the only buttons are the actions', async () => {
    await renderNotFound()

    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('the title takes the focus on mount, by code only', async () => {
    const { heading } = await renderNotFound()

    expect(heading.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(heading)
  })

  it('E2 the reference goes under the meta line, before the actions', async () => {
    await renderNotFound(<span>Referencia: 7F3K-92QD</span>)

    const code = screen.getByText('Error 404')
    const reference = screen.getByText('Referencia: 7F3K-92QD')
    const action = screen.getByRole('link', { name: 'Ir al inicio' })
    expect(code.compareDocumentPosition(reference) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      reference.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('E3 the page fills the screen on the chrome background and stacks the actions', async () => {
    const { main } = await renderNotFound()

    const page = main.parentElement
    expect(page?.className).toMatch(/min-h-screen/)
    expect(page?.className).toMatch(/bg-chrome/)
    expect(screen.getByRole('link', { name: 'Ir al inicio' }).parentElement?.className).toMatch(
      /flex-col/,
    )
  })

  it('shows no reference line without a reference', async () => {
    const { main } = await renderNotFound()

    expect(main.textContent).not.toContain('Referencia')
  })

  it('@id:companies-73-20 a warning page wears the lock in the warning tint and may have no code line', () => {
    render(
      <SystemPage
        status="warning"
        title="Ya no tienes acceso"
        body="Sigues en la empresa."
        actions={<a href="/companies">Ir a mis empresas</a>}
      />,
    )

    const icon = screen.getByRole('heading', { level: 1 }).parentElement?.querySelector('svg')
    expect(icon?.parentElement?.className).toContain('bg-warn-bg')
    expect(screen.queryByText(/^Error/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Ir a mis empresas' })).toBeTruthy()
  })
  it('@id:companies-73-20 the help line goes after the actions, centred', () => {
    render(
      <SystemPage
        status="warning"
        title="Ya no tienes acceso"
        body="Sigues en la empresa."
        actions={<a href="/companies">Ir a mis empresas</a>}
        help="Pide a un administrador que te dé acceso en otra unidad."
      />,
    )

    const link = screen.getByRole('link', { name: 'Ir a mis empresas' })
    const help = screen.getByText('Pide a un administrador que te dé acceso en otra unidad.')
    expect(link.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(help.className).toContain('text-center')
  })
})
