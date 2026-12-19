import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { memberConfig } from '../test-support/ui/sample.test-support'
import { renderPanel } from './filters.test-support'

// #395, «El panel de filtros en dos niveles» (the person, 2026-12-13): past 3 filters, or a group of more than 8
// options, an index and one filter at a time. `manyGroups` is Rol, Estado, Equipo (10 options) and Periodo (single).
const panel = () => screen.getByRole('dialog', { name: 'Filtros' })
const index = (name: RegExp | string) => within(panel()).getByRole('button', { name })
const BOLD = /\bfont-(semibold|bold)\b/
const back = () => within(panel()).getByRole('button', { name: 'Filtros' })

it.fails('#395 past 3 filters the panel opens on the index: one row per filter with what it has chosen, and ›', async () => {
  await renderPanel({ manyGroups: true })

  expect(within(panel()).queryAllByRole('checkbox')).toHaveLength(0)
  const rows = within(panel()).getAllByRole('button', { name: /^[^:]+: / })
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
    'Rol: Todos',
    'Estado: Todos',
    'Equipo: Todos los equipos',
    'Periodo: Últimos 30 días',
  ])
})

it.fails('#395 a group of more than 8 options alone makes two levels, even with 3 filters or fewer', async () => {
  const config = memberConfig({ manyGroups: true })
  await renderPanel({
    config: { ...config, filters: config.filters?.filter((g) => g.id === 'team') },
  })

  expect(within(panel()).queryAllByRole('checkbox')).toHaveLength(0)
  expect(index(/Equipo/)).toBeTruthy()
})

it.fails('#395 with 3 filters or fewer and short groups everything is one level (no index)', async () => {
  const config = memberConfig({ manyGroups: true })
  await renderPanel({
    config: {
      ...config,
      filters: config.filters?.filter((g) => g.id !== 'team' && g.id !== 'period'),
    },
  })

  expect(within(panel()).getAllByRole('checkbox')).toHaveLength(5)
})

it.fails("#395 «nothing chosen» says the group's `all` text, else the labels' «Todos»", async () => {
  await renderPanel({ manyGroups: true })

  expect(index('Equipo: Todos los equipos')).toBeTruthy()
  expect(index('Rol: Todos')).toBeTruthy()
})

it.fails('#395 what is chosen is written in bold; «nothing chosen» is not', async () => {
  await renderPanel({ manyGroups: true, f: { role: ['owner'], period: ['7d'] } })

  const summary = (row: string, text: string) => within(index(row)).getByText(text).className
  expect(summary('Rol: Propietario', 'Propietario')).toMatch(BOLD)
  expect(summary('Periodo: Últimos 7 días', 'Últimos 7 días')).toMatch(BOLD)
  expect(summary('Estado: Todos', 'Todos')).not.toMatch(BOLD)
})

it.fails('#395 the default of a single group is shown but not in bold', async () => {
  await renderPanel({ manyGroups: true })

  const summary = within(index('Periodo: Últimos 30 días')).getByText('Últimos 30 días')
  expect(summary.className).not.toMatch(BOLD)
})

it.fails('#395 two chosen say the first and «y 1 más»; three, «y 2 más»', async () => {
  await renderPanel({
    manyGroups: true,
    f: { role: ['owner', 'admin', 'member'], active: ['yes', 'no'] },
  })

  expect(index('Rol: Propietario y 2 más')).toBeTruthy()
  expect(index('Estado: Activo y 1 más')).toBeTruthy()
})

it.fails("#395 a row of the index opens its filter: «‹ Filtros» to go back and only that group's options", async () => {
  await renderPanel({ manyGroups: true })

  fireEvent.click(index(/^Rol/))

  expect(back()).toBeTruthy()
  expect(
    within(panel())
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent),
  ).toEqual(['Propietario1', 'Administrador2', 'Miembro3'])
  expect(within(panel()).queryByRole('button', { name: /^Estado/ })).toBeNull()
})

it.fails('#395 «‹ Filtros» goes back to the index, and what was picked shows there', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Rol/))
  fireEvent.click(within(panel()).getByRole('checkbox', { name: /Administrador/ }))

  fireEvent.click(back())

  expect(index('Rol: Administrador')).toBeTruthy()
  expect(within(panel()).queryAllByRole('checkbox')).toHaveLength(0)
})

it.fails('#395 in a filter of one choice, picking returns by itself to the index', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Periodo/))

  fireEvent.click(within(panel()).getByRole('radio', { name: /Últimos 90 días/ }))

  expect(index('Periodo: Últimos 90 días')).toBeTruthy()
  expect(within(panel()).queryAllByRole('radio')).toHaveLength(0)
})

it.fails('#395 in a filter of many choices, picking stays in the filter', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Rol/))

  fireEvent.click(within(panel()).getByRole('checkbox', { name: /Miembro/ }))

  expect(back()).toBeTruthy()
})

it.fails('#395 a group of more than 6 options has a search inside it that narrows the options', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Equipo/))
  expect(within(panel()).getAllByRole('checkbox')).toHaveLength(10)

  fireEvent.change(within(panel()).getByRole('searchbox', { name: 'Buscar equipo' }), {
    target: { value: 'equipo c' },
  })

  expect(
    within(panel())
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent),
  ).toEqual(['Equipo C'])
})

it.fails('#395 a group of 6 options or fewer has no search', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Rol/))

  expect(within(panel()).queryByRole('searchbox')).toBeNull()
})

it.fails('#395 the options sit in a box that scrolls inside, with the search outside it (fixed on top)', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Equipo/))

  const box = within(panel()).getAllByRole('checkbox')[0]?.closest('[class*="overflow-y-auto"]')
  expect(box).not.toBeNull()
  expect(box?.className).toMatch(/max-h-/)
  expect(box?.contains(within(panel()).getByRole('searchbox'))).toBe(false)
})

it.fails('#395 the footer is the same in both levels: «Quitar filtros» and «Mostrar N», on the index and inside a filter', async () => {
  await renderPanel({ manyGroups: true, draftTotal: () => 9 })
  expect(within(panel()).getByRole('button', { name: 'Quitar filtros' })).toBeTruthy()
  expect(within(panel()).getByRole('button', { name: 'Mostrar 9' })).toBeTruthy()

  fireEvent.click(index(/^Rol/))

  expect(within(panel()).getByRole('button', { name: 'Quitar filtros' })).toBeTruthy()
  expect(within(panel()).getByRole('button', { name: 'Mostrar 9' })).toBeTruthy()
})

it.fails('#395 the draft is kept across levels and «Mostrar» applies all of it from the index', async () => {
  const { onApply } = await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Rol/))
  fireEvent.click(within(panel()).getByRole('checkbox', { name: /Propietario/ }))
  fireEvent.click(back())
  fireEvent.click(index(/^Periodo/))
  fireEvent.click(within(panel()).getByRole('radio', { name: /Últimos 7 días/ }))

  fireEvent.click(within(panel()).getByRole('button', { name: /^Mostrar/ }))

  expect(onApply).toHaveBeenCalledExactlyOnceWith({ role: ['owner'], period: ['7d'] })
})

it.fails('#395 «Quitar filtros» inside a filter empties the whole draft', async () => {
  await renderPanel({ manyGroups: true, f: { role: ['owner'], active: ['no'] } })
  fireEvent.click(index(/^Rol/))

  fireEvent.click(within(panel()).getByRole('button', { name: 'Quitar filtros' }))
  fireEvent.click(back())

  expect(index('Rol: Todos')).toBeTruthy()
  expect(index('Estado: Todos')).toBeTruthy()
})

it.fails('#395 each level slides in: the filter from the right, the index from the left, and none with reduced motion', async () => {
  await renderPanel({ manyGroups: true })
  fireEvent.click(index(/^Rol/))
  const level = within(panel()).getAllByRole('checkbox')[0]?.closest('[data-level]')
  expect(level?.getAttribute('data-level')).toBe('filter')
  expect(level?.className).toContain('motion-reduce:animate-none')

  fireEvent.click(back())

  const home = index(/^Rol/).closest('[data-level]')
  expect(home?.getAttribute('data-level')).toBe('index')
  expect(home?.className).toContain('motion-reduce:animate-none')
})
