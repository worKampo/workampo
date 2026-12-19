import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { AppShell } from '../layout/layout'
import { DataList } from './data-list'
import { LABELS } from './test-support/labels.test-support'
import { baseState, memberConfig, page } from './test-support/ui/sample.test-support'

// #395, «Ancho de la página de una tabla»: `DataList` asks the app shell for the sum of its visible columns' widths
// (`usePageWidth`), on a main list; the shell floors it at 1280 px (`--page-table`). A list that is not the page's
// main table asks for nothing and the page stays at 880 px. Nombre 500 + Rol 400 + Alta 300 + Puntos 200 = 1400;
// Correo (off by default) is 240.
const SHELL_LABELS = {
  skipToContent: 'Saltar al contenido',
  navigation: 'Principal',
  openNav: 'Abrir menú',
  closeNav: 'Cerrar menú',
  navDialog: 'Menú',
  unpin: 'Soltar menú lateral',
  shortcut: 'Ctrl \\',
  expand: 'Desplegar menú lateral',
  pin: 'Fijar menú lateral',
}

const WIDE = memberConfig().columns.map((column) => ({
  ...column,
  width: { name: 500, role: 400, joined: 300, points: 200, email: 240 }[column.id] ?? 100,
}))

async function renderInShell(over: Parameters<typeof memberConfig>[0], hidden: string[]) {
  const config = memberConfig({ columns: WIDE, ...over })

  function Page() {
    const [collapsed, setCollapsed] = useState(false)

    return (
      <AppShell
        labels={SHELL_LABELS}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        company={<span>Empresa</span>}
        nav={<span>Menú</span>}
        user={<span>Ana</span>}
      >
        <DataList
          config={config}
          data={page()}
          labels={LABELS}
          state={baseState({ hidden })}
          onStateChange={() => {}}
        />
      </AppShell>
    )
  }

  return render(<Page />)
}

const main = () => screen.getByRole('main')

it('#395 a main list asks for the sum of its visible columns', async () => {
  await renderInShell({}, ['email'])

  expect(main().className.split(/\s+/)).not.toContain('max-w-220')
  expect(main().getAttribute('style')).toContain('1400px')
})

it('#395 a list with bulk actions adds its selection column (40 px)', async () => {
  const select = { bulk: [{ id: 'x', label: 'Eliminar', act: () => undefined }] }
  await renderInShell({ select }, ['email'])

  expect(main().getAttribute('style')).toContain('1440px')
})

it('#395 turning a column on in «Columnas visibles» makes the page ask for more', async () => {
  await renderInShell({}, [])

  expect(main().getAttribute('style')).toContain('1640px')
})

it('#395 a list with few columns still asks (the shell floors it at --page-table)', async () => {
  await renderInShell({ columns: WIDE.slice(0, 1) }, [])

  expect(main().getAttribute('style')).toContain('var(--page-table)')
  expect(main().className.split(/\s+/)).not.toContain('max-w-220')
})

it('#395 a page without a table stays at 880 px', async () => {
  render(
    <AppShell
      labels={SHELL_LABELS}
      collapsed={false}
      onCollapsedChange={() => {}}
      company={<span>Empresa</span>}
      nav={<span>Menú</span>}
      user={<span>Ana</span>}
    >
      <p>Ajustes</p>
    </AppShell>,
  )

  expect(main().className.split(/\s+/)).toContain('max-w-220')
})

it("#395 a list inside a page that is not the main table (a drawer's short list) asks for nothing", async () => {
  await renderInShell({ main: false, limit: 5 }, ['email'])

  expect(main().className.split(/\s+/)).toContain('max-w-220')
})
