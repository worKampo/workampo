import { render, screen } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { expect, it } from 'vitest'
import { AppShell } from './app-shell/app-shell'
import { LABELS } from './app-shell/test-support/fixtures.test-support'

// First wave of #395, «Ancho de la página de una tabla»: `layout/page-width.tsx` does not exist yet. Contract:
// `usePageWidth(px: number | null)`, called by a page, asks the app shell for its width. None (or null): 880 px, the
// `max-w-220` of today. A number: from `--page-table` (1280 px) up to the screen, growing past 1280 with it, so the
// main's `max-width` is `max(var(--page-table), <px>px)` and `max-w-220` is gone.
const PAGE_WIDTH = './page-width'
const loadHook = async () =>
  (await import(/* @vite-ignore */ PAGE_WIDTH)).usePageWidth as (px: number | null) => void

async function renderPage({ ask }: { ask?: number | null }) {
  if (ask === undefined) return render(<Shell content={<p>Sin tabla</p>} />)
  const usePageWidth = await loadHook()
  function Page() {
    usePageWidth(ask as number | null)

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

it('#395 a page that asks for nothing stays at 880 px (max-w-220), as today', async () => {
  await renderPage({})

  expect(classes()).toContain('max-w-220')
})

it.fails('#395 a page that asks for null stays at 880 px too', async () => {
  await renderPage({ ask: null })

  expect(classes()).toContain('max-w-220')
})

it.fails('#395 a table page leaves 880 px and asks from --page-table up to its columns', async () => {
  await renderPage({ ask: 1500 })

  expect(classes()).not.toContain('max-w-220')
  const style = main().getAttribute('style') ?? ''
  expect(style).toContain('var(--page-table)')
  expect(style).toContain('1500px')
})

it.fails('#395 a page that asks for less than 1280 px still starts from --page-table', async () => {
  await renderPage({ ask: 900 })

  expect(classes()).not.toContain('max-w-220')
  expect(main().getAttribute('style')).toContain('var(--page-table)')
})

it.fails('#395 the width follows the number the page asks for', async () => {
  const usePageWidth = await loadHook()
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

it.fails('#395 leaving the page gives the width back: 880 px again', async () => {
  const usePageWidth = await loadHook()
  function Page() {
    usePageWidth(1500)

    return <p>Tabla</p>
  }
  const { rerender } = render(<Shell content={<Page />} />)
  expect(classes()).not.toContain('max-w-220')

  rerender(<Shell content={<p>Ajustes</p>} />)

  expect(classes()).toContain('max-w-220')
})
