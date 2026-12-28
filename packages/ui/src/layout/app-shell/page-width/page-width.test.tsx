import { render, screen } from '@testing-library/react'
import { type ReactNode, Suspense, use, useState } from 'react'
import { expect, it } from 'vitest'
import { AppShell } from '../app-shell'
import { LABELS } from '../test-support/_shared/fixtures.test-support'
import { usePageWidth } from './page-width'

// `usePageWidth(px)`, called by a page, asks the app shell for its width: none or null keeps 880 px (`max-w-220`); a number goes from `--page-table` up to the columns.
function renderPage({ ask }: { ask?: number | null }) {
  if (ask === undefined) return render(<Shell content={<p>Sin tabla</p>} />)
  function Page() {
    usePageWidth(ask ?? null)

    return <p>Una página</p>
  }

  return render(<Shell content={<Page />} />)
}

function Shell({ content }: { content: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <AppShell
      labels={LABELS}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      company={<span>Empresa</span>}
      nav={<span>Menú</span>}
      user={<span>Ana</span>}
    >
      {content}
    </AppShell>
  )
}

const main = () => screen.getByRole('main')
const classes = () => main().className.split(/\s+/)

it('#395 a page that asks for nothing stays at 880 px (max-w-220), as today', () => {
  renderPage({})

  expect(classes()).toContain('max-w-220')
})

it('#395 a page that asks for null stays at 880 px too', () => {
  renderPage({ ask: null })

  expect(classes()).toContain('max-w-220')
})

it('#395 a table page leaves 880 px and asks from --page-table up to its columns', () => {
  renderPage({ ask: 1500 })

  expect(classes()).not.toContain('max-w-220')
  const style = main().getAttribute('style') ?? ''
  expect(style).toContain('var(--page-table)')
  expect(style).toContain('1500px')
})

it('#395 a page that asks for less than 1280 px still starts from --page-table', () => {
  renderPage({ ask: 900 })

  expect(classes()).not.toContain('max-w-220')
  expect(main().getAttribute('style')).toContain('var(--page-table)')
})

it('#395 the width follows the number the page asks for', () => {
  function Page({ px }: { px: number }) {
    usePageWidth(px)

    return <p>Tabla</p>
  }
  const { rerender } = render(<Shell content={<Page px={1400} />} />)
  expect(main().getAttribute('style')).toContain('1400px')

  rerender(<Shell content={<Page px={1800} />} />)

  expect(main().getAttribute('style')).toContain('1800px')
  expect(main().getAttribute('style')).not.toContain('1400px')
})

it('#395 leaving the page gives the width back: 880 px again', () => {
  function Page() {
    usePageWidth(1500)

    return <p>Tabla</p>
  }
  const { rerender } = render(<Shell content={<Page />} />)
  expect(classes()).not.toContain('max-w-220')

  rerender(<Shell content={<p>Ajustes</p>} />)

  expect(classes()).toContain('max-w-220')
})

it('#718 a page hidden behind the skeleton of the next one gives the width back meanwhile', () => {
  const never = new Promise<void>(() => {})
  function Page({ next }: { next: boolean }) {
    usePageWidth(1500)

    return next ? <Waiting /> : <p>Tabla</p>
  }
  function Waiting(): ReactNode {
    return use(never) as never
  }
  const content = (next: boolean) => (
    <Suspense fallback={<p>Esqueleto</p>}>
      <Page next={next} />
    </Suspense>
  )
  const { rerender } = render(<Shell content={content(false)} />)
  expect(classes()).not.toContain('max-w-220')

  rerender(<Shell content={content(true)} />)

  expect(screen.getByText('Esqueleto')).toBeTruthy()
  expect(classes()).toContain('max-w-220')
})

it("#395 a secondary list that asks for null keeps the main table's width, open and after it closes", () => {
  function Main() {
    usePageWidth(1500)

    return <p>Tabla</p>
  }
  function Secondary() {
    usePageWidth(null)

    return <p>Lista corta</p>
  }
  const { rerender } = render(<Shell content={<Main />} />)

  rerender(
    <Shell
      content={
        <>
          <Main />
          <Secondary />
        </>
      }
    />,
  )
  expect(main().getAttribute('style')).toContain('1500px')

  rerender(<Shell content={<Main />} />)
  expect(main().getAttribute('style')).toContain('1500px')
})
