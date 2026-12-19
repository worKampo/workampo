import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderPanel } from './filters.test-support'

// #395, «Filtros»: the panel in one level (3 filters or fewer, short groups: «Equipo»), its draft and its footer.
const panel = () => screen.getByRole('dialog', { name: 'Filtros' })
const option = (name: RegExp | string) => within(panel()).getByRole('checkbox', { name })

it.fails('#395 one level: a labelled dialog with a group per filter and a checkbox per option', async () => {
  await renderPanel()

  expect(within(panel()).getByRole('group', { name: 'Rol' })).toBeTruthy()
  expect(within(panel()).getByRole('group', { name: 'Estado' })).toBeTruthy()
  expect(
    within(panel())
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent),
  ).toEqual(['Propietario1', 'Administrador2', 'Miembro3', 'Activo4', 'Inactivo2'])
  expect(within(panel()).queryByRole('button', { name: /Rol:/ })).toBeNull()
})

it.fails('#395 the options start as the applied filters say', async () => {
  await renderPanel({ f: { role: ['admin'], active: ['no'] } })

  expect((option(/Administrador/) as HTMLInputElement).checked).toBe(true)
  expect((option(/Inactivo/) as HTMLInputElement).checked).toBe(true)
  expect((option(/Propietario/) as HTMLInputElement).checked).toBe(false)
})

it.fails("#395 the counts of each option come from `counts` (the server's)", async () => {
  await renderPanel({
    counts: { role: { owner: 7, admin: 0, member: 12 }, active: { yes: 3, no: 1 } },
  })

  expect(option(/Propietario/).closest('label')?.textContent).toBe('Propietario7')
  expect(option(/Miembro/).closest('label')?.textContent).toBe('Miembro12')
})

it.fails('#395 an option with no count is drawn without one', async () => {
  await renderPanel({ counts: undefined })

  expect(option(/Propietario/).closest('label')?.textContent).toBe('Propietario')
})

it.fails('#395 choosing options only edits the draft: nothing is applied until «Mostrar»', async () => {
  const { onApply } = await renderPanel()

  fireEvent.click(option(/Propietario/))
  fireEvent.click(option(/Administrador/))

  expect(onApply).not.toHaveBeenCalled()
  expect((option(/Propietario/) as HTMLInputElement).checked).toBe(true)
})

it.fails('#395 «Mostrar» applies the draft: every group with what it picked', async () => {
  const { onApply } = await renderPanel({ draftTotal: () => undefined })

  fireEvent.click(option(/Propietario/))
  fireEvent.click(option(/Administrador/))
  fireEvent.click(option(/Inactivo/))
  fireEvent.click(within(panel()).getByRole('button', { name: 'Mostrar' }))

  expect(onApply).toHaveBeenCalledExactlyOnceWith({ role: ['owner', 'admin'], active: ['no'] })
})

it.fails('#395 unchecking again takes the value out of the draft, and an emptied group is left out', async () => {
  const { onApply } = await renderPanel({ f: { role: ['admin'] } })

  fireEvent.click(option(/Administrador/))
  fireEvent.click(within(panel()).getByRole('button', { name: /^Mostrar/ }))

  expect(onApply).toHaveBeenCalledExactlyOnceWith({})
})

it.fails("#395 «Mostrar N» takes N from the page's `draftTotal`, asked with the draft", async () => {
  const draftTotal = vi.fn((f: Record<string, string[]>) => (f.role?.length ? 12 : 120))
  await renderPanel({ draftTotal })
  expect(within(panel()).getByRole('button', { name: 'Mostrar 120' })).toBeTruthy()

  fireEvent.click(option(/Propietario/))

  expect(draftTotal).toHaveBeenLastCalledWith({ role: ['owner'] })
  expect(within(panel()).getByRole('button', { name: 'Mostrar 12' })).toBeTruthy()
})

it.fails('#395 without `draftTotal` the button reads «Mostrar» alone', async () => {
  await renderPanel()

  expect(within(panel()).getByRole('button', { name: 'Mostrar' })).toBeTruthy()
})

it.fails('#395 «Quitar filtros» empties the draft and applies nothing by itself', async () => {
  const { onApply } = await renderPanel({ f: { role: ['owner'], active: ['yes'] } })

  fireEvent.click(within(panel()).getByRole('button', { name: 'Quitar filtros' }))

  expect(onApply).not.toHaveBeenCalled()
  expect(
    within(panel())
      .getAllByRole('checkbox')
      .every((box) => !(box as HTMLInputElement).checked),
  ).toBe(true)
  fireEvent.click(within(panel()).getByRole('button', { name: /^Mostrar/ }))
  expect(onApply).toHaveBeenCalledExactlyOnceWith({})
})

it.fails('#395 a group of one choice (the period) is a radio group, and its default is the one chosen and does not count', async () => {
  const { onApply } = await renderPanel({ manyGroups: true })
  fireEvent.click(within(panel()).getByRole('button', { name: /Periodo/ }))

  const radios = within(panel()).getAllByRole('radio')
  expect(radios.map((radio) => (radio as HTMLInputElement).checked)).toEqual([false, true, false])

  fireEvent.click(within(panel()).getByRole('radio', { name: /Últimos 7 días/ }))
  fireEvent.click(screen.getByRole('button', { name: /^Mostrar/ }))
  expect(onApply).toHaveBeenCalledExactlyOnceWith({ period: ['7d'] })
})

it.fails('#395 picking the default of a single group applies no filter for it', async () => {
  const { onApply } = await renderPanel({ manyGroups: true, f: { period: ['7d'] } })
  fireEvent.click(within(panel()).getByRole('button', { name: /Periodo/ }))

  fireEvent.click(within(panel()).getByRole('radio', { name: /Últimos 30 días/ }))
  fireEvent.click(screen.getByRole('button', { name: /^Mostrar/ }))

  expect(onApply).toHaveBeenCalledExactlyOnceWith({})
})

it.fails('#395 Esc or the close action reports it without applying', async () => {
  const onClose = vi.fn()
  const { onApply } = await renderPanel({ onClose })

  fireEvent.keyDown(panel(), { key: 'Escape' })

  expect(onClose).toHaveBeenCalledOnce()
  expect(onApply).not.toHaveBeenCalled()
})
