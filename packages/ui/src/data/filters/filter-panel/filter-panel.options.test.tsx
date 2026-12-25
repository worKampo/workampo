import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ListFilterGroup } from '../../config/_shared/list-config'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import { type Member, memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { renderPanel } from '../filters.test-support'
import { FilterPanel } from './filter-panel'

// Ticket #597: a range of days, options in a tree, a search without accents and values that are no option.
const PERIOD: ListFilterGroup<Member> = {
  id: 'period',
  label: 'Periodo',
  single: { def: '30' },
  options: [
    { value: '1', label: 'Hoy' },
    { value: '30', label: 'Últimos 30 días' },
  ],
  range: { label: 'Personalizado', from: 'Desde', to: 'Hasta' },
  nameOf: (value) => (value.includes('..') ? `Del ${value}` : undefined),
}
const WHERE: ListFilterGroup<Member> = {
  id: 'where',
  label: 'Dónde',
  search: 'Buscar unidad',
  options: [
    { value: 'root', label: 'Toda la empresa' },
    { value: 'norte', label: 'Sede Norte', depth: 1 },
    { value: 'almacen', label: 'Almacén', depth: 2, under: 'Sede Norte' },
    ...['a', 'b', 'c', 'd', 'e', 'f'].map((value) => ({ value, label: `Unidad ${value}` })),
  ],
  nameOf: () => 'Otra unidad',
}
// With more than three filters the panel has its two levels whatever the options that have arrived.
const EMPTY_ONES = ['Área', 'Acción'].map((label) => ({ id: label, label, options: [] }))
afterEach(() => {
  vi.restoreAllMocks()
})
const panel = () => within(screen.getByRole('dialog', { name: 'Filtros' }))
async function open(row: RegExp, f = {}) {
  const view = await renderPanel({ config: memberConfig({ filters: [PERIOD, WHERE] }), f })
  fireEvent.click(panel().getByRole('button', { name: row }))

  return view
}
const apply = () => fireEvent.click(panel().getByRole('button', { name: /^Mostrar/ }))
const back = () => fireEvent.click(panel().getByRole('button', { name: 'Filtros' }))
const type = (label: string, value: string) =>
  fireEvent.change(panel().getByLabelText(label), { target: { value } })

it('the range stays open for its two days, and goes to the draft as they are chosen', async () => {
  const { onApply } = await open(/^Periodo/)
  expect(panel().queryByLabelText('Desde')).toBeNull()

  fireEvent.click(panel().getByRole('radio', { name: 'Personalizado' }))
  type('Desde', '2026-12-01')
  type('Hasta', '2026-12-05')
  back()

  expect(panel().getByRole('button', { name: 'Periodo: Del 2026-12-01..2026-12-05' })).toBeTruthy()
  apply()
  expect(onApply).toHaveBeenCalledExactlyOnceWith({ period: ['2026-12-01..2026-12-05'] })
})

it('the arrows choose as they move and stay; Enter on the chosen one goes back to the index', async () => {
  await open(/^Periodo/)
  const today = panel().getByRole('radio', { name: 'Hoy' })
  fireEvent.keyDown(panel().getByRole('radio', { name: 'Últimos 30 días' }), { key: 'ArrowUp' })
  fireEvent.click(today)
  fireEvent.keyUp(today, { key: 'ArrowUp' })
  expect(panel().getByRole('radio', { name: 'Personalizado' })).toBeTruthy()

  fireEvent.keyDown(today, { key: 'Enter' })

  expect(panel().getByRole('button', { name: 'Periodo: Hoy' })).toBeTruthy()
})

it('an option of the tree says what is above it to who does not see the indent', async () => {
  await open(/^Dónde/)

  const option = panel().getByRole('checkbox', { name: 'Almacén' })
  const described = document.getElementById(option.getAttribute('aria-describedby') ?? '')

  expect(described?.textContent).toBe('Sede Norte')
})

it('one day is enough; with none it filters nothing', async () => {
  const { onApply } = await open(/^Periodo/)
  fireEvent.click(panel().getByRole('radio', { name: 'Personalizado' }))
  apply()
  expect(onApply).toHaveBeenLastCalledWith({})

  type('Hasta', '2026-12-05')
  apply()
  expect(onApply).toHaveBeenLastCalledWith({ period: ['..2026-12-05'] })
})

it('a year half typed is not a day yet: nothing is applied, not even the day before it, until it is whole', async () => {
  const { onApply } = await open(/^Periodo/, { period: ['2026-12-01..2026-12-05'] })
  const reported = vi.spyOn(HTMLInputElement.prototype, 'reportValidity')
  type('Desde', '0002-12-01')
  apply()
  expect(onApply).not.toHaveBeenCalled()
  expect(reported.mock.contexts).toEqual([panel().getByLabelText('Desde')])
  expect(reported).toHaveLastReturnedWith(false)

  type('Desde', '2026-12-02')
  apply()
  expect(onApply).toHaveBeenCalledExactlyOnceWith({ period: ['2026-12-02..2026-12-05'] })
})

it('with as many values as the API takes, the rest can not be checked until one goes', async () => {
  const max = { values: 2, text: 'Como mucho, 2 a la vez.' }
  const config = memberConfig({ filters: [PERIOD, { ...WHERE, max }] })
  await renderPanel({ config, f: { where: ['a'] } })
  fireEvent.click(panel().getByRole('button', { name: /^Dónde/ }))
  const box = (name: string) => panel().getByRole<HTMLInputElement>('checkbox', { name })
  expect(panel().queryByText(max.text)).toBeNull()

  fireEvent.click(box('Unidad b'))
  expect(panel().getByRole('status').textContent).toBe(max.text)
  expect(box('Unidad c').disabled).toBe(true)

  fireEvent.click(box('Unidad a'))
  expect(panel().queryByText(max.text)).toBeNull()
  expect(box('Unidad c').disabled).toBe(false)
})

it('another choice of the group leaves the range', async () => {
  const { onApply } = await open(/^Periodo/, { period: ['2026-12-01..'] })
  expect(panel().getByLabelText<HTMLInputElement>('Desde').value).toBe('2026-12-01')

  fireEvent.click(panel().getByRole('radio', { name: 'Hoy' }))
  apply()

  expect(onApply).toHaveBeenCalledExactlyOnceWith({ period: ['1'] })
})

it('the search ignores accents, and says what is above each unit it finds', async () => {
  await open(/^Dónde/)
  expect(panel().queryByText('Sede Norte', { selector: '.truncate' })).toBeNull()

  fireEvent.change(panel().getByRole('searchbox'), { target: { value: 'ALMACEN' } })

  expect(
    panel()
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent),
  ).toEqual(['AlmacénSede Norte'])
})

it('a value that is no option goes first, checked, and can be unchecked and checked again', async () => {
  const { onApply } = await open(/^Dónde: Otra unidad/, { where: ['gone'] })
  const [first] = panel().getAllByRole('checkbox', { checked: true })
  expect(first?.closest('label')?.textContent).toBe('Otra unidad')

  fireEvent.click(first as HTMLElement)
  apply()
  expect(onApply).toHaveBeenLastCalledWith({})

  fireEvent.click(panel().getByRole('checkbox', { name: 'Otra unidad' }))
  apply()
  expect(onApply).toHaveBeenLastCalledWith({ where: ['gone'] })
})

it('a value whose option arrives with the filter open shows once, with the name of the option', async () => {
  const props = { labels: LABELS, f: { where: ['a'] }, onApply: () => {} }
  const loading = memberConfig({
    filters: [PERIOD, ...EMPTY_ONES, { ...WHERE, options: [] }],
  })
  const view = render(<FilterPanel config={loading} {...props} />)
  fireEvent.click(panel().getByRole('button', { name: /^Dónde/ }))
  expect(panel().getByRole('checkbox', { name: 'Otra unidad' })).toBeTruthy()

  view.rerender(
    <FilterPanel config={memberConfig({ filters: [PERIOD, ...EMPTY_ONES, WHERE] })} {...props} />,
  )

  expect(panel().queryByRole('checkbox', { name: 'Otra unidad' })).toBeNull()
  expect(panel().getAllByRole('checkbox', { name: 'Unidad a' })).toHaveLength(1)
})

it('a value that is no option takes the name found for it with the filter open', async () => {
  const props = { labels: LABELS, f: { where: ['gone'] }, onApply: () => {} }
  const named = (name: string) =>
    memberConfig({ filters: [PERIOD, { ...WHERE, nameOf: () => name }] })
  const view = render(<FilterPanel config={named('Otra unidad')} {...props} />)
  fireEvent.click(panel().getByRole('button', { name: /^Dónde/ }))

  view.rerender(<FilterPanel config={named('Sede cerrada')} {...props} />)

  expect(panel().getByRole('checkbox', { name: 'Sede cerrada' })).toBeTruthy()
  expect(panel().queryByRole('checkbox', { name: 'Otra unidad' })).toBeNull()
})

it('#396 going back to the view’s filters shows its days and its value that is no option', async () => {
  const filters = [PERIOD, { ...WHERE, options: [] }]
  const view = {
    id: 'january',
    label: 'Enero',
    set: { period: ['2026-01-01..2026-01-31'], where: ['gone'] },
  }
  const props = { labels: LABELS, view, onApply: () => {} }
  const f = { period: ['2026-01-05..2026-01-31'] }
  render(<FilterPanel config={memberConfig({ filters })} {...props} f={f} />)
  const from = () => (panel().getByLabelText('Desde') as HTMLInputElement).value
  expect(from()).toBe('2026-01-05')
  expect(panel().queryByRole('checkbox')).toBeNull()

  fireEvent.click(panel().getByRole('button', { name: 'Volver a los de la vista' }))

  expect(from()).toBe('2026-01-01')
  const gone = panel().getByRole('checkbox', { name: /Otra unidad/, checked: true })
  fireEvent.click(gone)
  expect(panel().getByRole('checkbox', { name: /Otra unidad/, checked: false })).toBeTruthy()
})
