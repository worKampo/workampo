import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { memberConfig } from './test-support/ui/sample.test-support'
import { renderList } from './toolbar/harness.test-support'

// #395, «Barra de las marcadas»: the bulk bar and the table's head stay in view on scroll, 8 px below the top, with a band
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
