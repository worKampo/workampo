import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { AppShell } from '../../layout/layout'
import { LABELS } from '../test-support/_shared/labels.test-support'
import { baseState, memberConfig, page } from '../test-support/ui/_shared/sample.test-support'
import { renderList } from '../toolbar/_shared/toolbar.test-support'
import { DataList } from './data-list'

// #395, the page layout of a table. First «Ancho de la página de una tabla»: `DataList` asks the app shell for the sum of its visible columns' widths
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

// Then «Barra de las marcadas»: the bulk bar and the table's head stay in view on scroll, 8 px below the top, with a band
// of the page's colour above them that hides the rows passing under; that band never covers the search's row. jsdom has
// no layout, so these check the classes that place them (`sticky`, the offsets and the band's tokens).
const SELECT = memberConfig({
  select: { bulk: [{ id: 'invite', label: 'Reenviar invitación', act: () => undefined }] },
})
const classes = (element: Element | null | undefined) => element?.className.split(/\s+/) ?? []
const heads = () => screen.getAllByRole('columnheader')
const bar = () => screen.getByRole('region', { name: 'Acciones en lote' }).parentElement

it("#395 the table's head sticks 8 px below the top, with the page's band above it and the frame's corners", async () => {
  await renderList()

  for (const head of heads())
    expect(classes(head)).toEqual(expect.arrayContaining(['sticky', 'top-2']))
  expect(classes(heads()[1])).toContain('shadow-(--shadow-table-band)')
  expect(classes(heads()[0])).toEqual(
    expect.arrayContaining(['first:rounded-ss-lg', 'first:shadow-(--shadow-table-band-start)']),
  )
})

it("#395 the frame clips the head's band while it is not stuck, and leaves its top line to the head", async () => {
  await renderList()

  const frame = screen.getByRole('table').parentElement
  expect(classes(frame)).toEqual(expect.arrayContaining(['overflow-clip', 'border-t-0']))
  expect(classes(heads()[0])).toContain('border-t')
})

it('#395 with rows chosen the bulk bar sticks 8 px below the top with its band, and the head sticks right under it', async () => {
  await renderList({ config: SELECT })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  expect(classes(bar())).toEqual(
    expect.arrayContaining(['sticky', 'top-2', 'shadow-(--shadow-bulk-band)']),
  )
  for (const head of heads()) {
    expect(classes(head)).toEqual(expect.arrayContaining(['sticky', 'top-14.5']))
    expect(classes(head)).not.toContain('top-2')
    expect(classes(head).some((name) => name.includes('shadow-(--shadow-table-band'))).toBe(false)
  }
  expect(classes(screen.getByRole('table').parentElement)).toContain('rounded-t-none')
})

it('#395 the search row sits above the stuck band (a layer over the bar and the head), and does not stick', async () => {
  await renderList({ config: SELECT })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  const toolbar = screen.getByRole('searchbox').closest('.z-5')
  expect(classes(toolbar)).toContain('relative')
  expect(classes(toolbar)).not.toContain('sticky')
  expect(classes(bar())).toContain('z-4')
  expect(classes(heads()[0])).toContain('z-3')
})
