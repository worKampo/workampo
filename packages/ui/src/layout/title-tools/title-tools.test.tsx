import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadTooltip } from '../../overlays/_shared/load-tooltip'
import { CardScreen } from '../card-screen/card-screen'
import { Page } from '../page/page'
import { TitleToolsProvider } from './title-tools.provider'

// The Radix chunk loads on the first focus; warmed here so a slow machine cannot outlast findByRole's 1 s.
beforeAll(async () => {
  await loadTooltip()
})

const HELP = {
  href: '/docs/home',
  label: 'Ayuda sobre esta página (se abre en otra pestaña)',
  tooltip: 'Ayuda sobre esta página',
}
const COPY = { label: 'Copiar enlace', onCopy: () => undefined }

const screens = {
  Page: (title: ReactNode) => <Page title={title}>content</Page>,
  CardScreen: (title: ReactNode) => <CardScreen title={title}>content</CardScreen>,
}

describe.each(Object.entries(screens))('the title tools of %s', (_name, screen_) => {
  it('@id:companies-359-1 E1 puts the copy button after the h1, outside it, so the heading keeps its name', () => {
    const onCopy = vi.fn()
    render(
      <TitleToolsProvider value={{ copy: { label: 'Copiar enlace', onCopy } }}>
        {screen_('Inicio')}
      </TitleToolsProvider>,
    )

    const heading = screen.getByRole('heading', { level: 1, name: 'Inicio' })
    const button = screen.getByRole('button', { name: 'Copiar enlace' })
    fireEvent.click(button)

    expect(heading.contains(button)).toBe(false)
    expect(heading.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(onCopy).toHaveBeenCalledTimes(1)
  })

  it('@id:companies-359-3 E3 the copy button is hidden until the row is hovered or focused, and always visible without hover', () => {
    render(<TitleToolsProvider value={{ copy: COPY }}>{screen_('Inicio')}</TitleToolsProvider>)

    const button = screen.getByRole('button', { name: 'Copiar enlace' })
    // The fade sits on a wrapper, so the button keeps the transition of its press (ticket 543).
    const fade = button.parentElement as HTMLElement
    // The row is what reveals it, also with the focus anywhere in it (the help link).
    expect(fade.closest('.group\\/copy')?.contains(screen.getByRole('heading'))).toBe(true)
    // Tailwind's classes carry the rule: opacity 0 by default, back on hover of the row, on focus, and with no hover at all.
    expect(fade.classList.contains('opacity-0')).toBe(true)
    for (const when of [
      'group-hover/copy',
      'group-focus-within/copy',
      'has-focus-visible',
      '[@media(hover:none)]',
    ])
      expect(fade.classList.contains(`${when}:opacity-100`)).toBe(true)
    // It reappears with a fade, which a person who asks for less motion does not get.
    expect(fade.classList.contains('transition-opacity')).toBe(true)
    expect(fade.classList.contains('motion-reduce:transition-none')).toBe(true)
    // Nothing on the button overrides the transition of its press.
    expect(button.className).toContain('btn-press')
    expect(button.className).not.toMatch(/(^|\s)transition-/)
  })

  it('@id:companies-359-5 the help is always in sight', () => {
    render(<TitleToolsProvider value={{ help: HELP }}>{screen_('Inicio')}</TitleToolsProvider>)

    expect(screen.getByRole('link', { name: HELP.label }).closest('.opacity-0')).toBeNull()
  })

  it('@id:companies-359-3 E3 the tools never make the title row taller, also on a touch screen', () => {
    render(
      <TitleToolsProvider value={{ help: HELP, copy: COPY }}>
        {screen_('Inicio')}
      </TitleToolsProvider>,
    )

    for (const tool of [
      screen.getByRole('button', { name: 'Copiar enlace' }),
      screen.getByRole('link', { name: HELP.label }),
    ]) {
      expect(tool.className).toMatch(/(^|\s)-my-/)
    }
  })

  it('@id:companies-359-5 E5 the help link opens in another tab, is named as the agreement says and is always visible', () => {
    render(<TitleToolsProvider value={{ help: HELP }}>{screen_('Inicio')}</TitleToolsProvider>)

    const link = screen.getByRole('link', { name: HELP.label })
    expect(link.getAttribute('href')).toBe('/docs/home')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener')
    expect(link.querySelector('svg')).toBeTruthy()
    expect(link.className).not.toMatch(/(^|\s)opacity-0(\s|$)/)
    expect(screen.queryByRole('button', { name: 'Copiar enlace' })).toBeNull()
  })

  it('@id:companies-359-5 E5 the help link shows its tooltip on focus', async () => {
    render(<TitleToolsProvider value={{ help: HELP }}>{screen_('Inicio')}</TitleToolsProvider>)

    fireEvent.focus(screen.getByRole('link', { name: HELP.label }))

    expect((await screen.findByRole('tooltip')).textContent).toBe('Ayuda sobre esta página')
  })

  it('@id:companies-359-5 E5 the help comes before the copy button, both after the h1', () => {
    render(
      <TitleToolsProvider value={{ help: HELP, copy: COPY }}>
        {screen_('Inicio')}
      </TitleToolsProvider>,
    )

    const heading = screen.getByRole('heading', { level: 1, name: 'Inicio' })
    const help = screen.getByRole('link', { name: HELP.label })
    const copy = screen.getByRole('button', { name: 'Copiar enlace' })
    const after = (a: Node, b: Node) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING

    expect(after(heading, help)).toBeTruthy()
    expect(after(help, copy)).toBeTruthy()
    expect(heading.contains(help)).toBe(false)
  })

  it('@id:companies-359-10 E10 without a provider, or without a tool, that tool is not drawn', () => {
    const { unmount } = render(screen_('Inicio'))
    expect(screen.queryByRole('button', { name: 'Copiar enlace' })).toBeNull()
    expect(screen.queryByRole('link', { name: HELP.label })).toBeNull()
    unmount()

    render(<TitleToolsProvider value={{ help: HELP }}>{screen_('Inicio')}</TitleToolsProvider>)
    expect(screen.queryByRole('button', { name: 'Copiar enlace' })).toBeNull()
    expect(screen.getByRole('link', { name: HELP.label })).toBeTruthy()
  })

  it('@id:companies-359-1 E1 draws no tools while there is no title, and draws them when it arrives', () => {
    const tools = { help: HELP, copy: COPY }
    const { rerender } = render(
      <TitleToolsProvider value={tools}>{screen_(undefined)}</TitleToolsProvider>,
    )
    expect(screen.queryByRole('button', { name: 'Copiar enlace' })).toBeNull()
    expect(screen.queryByRole('link', { name: HELP.label })).toBeNull()

    rerender(<TitleToolsProvider value={tools}>{screen_('Inicio')}</TitleToolsProvider>)

    expect(screen.getByRole('button', { name: 'Copiar enlace' })).toBeTruthy()
    expect(screen.getByRole('link', { name: HELP.label })).toBeTruthy()
  })

  it('@id:companies-359-1 E1 a long title in another script keeps the tools in its own row, and its accessible name', () => {
    const title =
      'Cooperativa Agrícola Ñandú 日本語のとても長い名前 — Sociedad Limitada Unipersonal '
        .repeat(4)
        .trim()
    render(
      <TitleToolsProvider value={{ help: HELP, copy: COPY }}>{screen_(title)}</TitleToolsProvider>,
    )

    const heading = screen.getByRole('heading', { level: 1, name: title })
    const row = heading.parentElement as HTMLElement
    expect(within(row).getByRole('button', { name: 'Copiar enlace' })).toBeTruthy()
    expect(within(row).getByRole('link', { name: HELP.label })).toBeTruthy()
    // The row lets the title wrap and the tools sit at its end (logical position, so RTL flips it).
    expect(row.className).toMatch(/(^|\s)flex(\s|$)/)
    expect(row.className).toMatch(/flex-wrap|items-start|items-baseline|items-center/)
  })
})
