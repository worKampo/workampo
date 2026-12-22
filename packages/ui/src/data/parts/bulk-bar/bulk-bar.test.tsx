import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import { memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { tooltipOf } from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderBulk } from '../_shared/parts.test-support'
import { BulkBar } from './bulk-bar'

// #395, «Barra de las marcadas» and «Iconos en las acciones»: the page's actions with text first, then, after a
// line, the actions common to every table as icon buttons with a tooltip.
const PRINT = <svg data-testid="print" aria-hidden="true" />

function config(act = vi.fn(), common = vi.fn()) {
  return {
    act,
    common,
    config: memberConfig({
      select: {
        bulk: [
          { id: 'invite', label: 'Reenviar invitación', act },
          { id: 'remove', label: 'Eliminar', act: () => undefined },
        ],
        common: [{ id: 'print', label: 'Imprimir las marcadas', icon: PRINT, act: common }],
      },
    }),
  }
}
const bar = () => screen.getByRole('region', { name: 'Acciones en lote' })

it('#395 nothing chosen, nothing drawn', async () => {
  const { container } = await renderBulk({ selected: [], config: config().config })

  expect(container.textContent).toBe('')
})

it('#395 a region «Acciones en lote» with the count as a status, in bold', async () => {
  await renderBulk({ config: config().config })

  const status = within(bar()).getByRole('status')
  expect(status.textContent).toBe('2 seleccionados')
  expect(status.className).toMatch(/\bfont-(semibold|bold)\b/)
})

it('#395 one chosen says «1 seleccionado»', async () => {
  await renderBulk({ config: config().config, selected: ['m1'] })

  expect(within(bar()).getByRole('status').textContent).toBe('1 seleccionado')
})

it("#395 the page's actions have text and come before the common ones, which are icon only", async () => {
  await renderBulk({ config: config().config })

  const buttons = within(bar()).getAllByRole('button')
  expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
    'Reenviar invitación',
    'Eliminar',
    'Imprimir las marcadas',
  ])
  const print = buttons[2] as HTMLElement
  expect(print.textContent).toBe('')
  expect(within(print).getByTestId('print')).toBeTruthy()
})

it('#395 a line separates the two kinds', async () => {
  await renderBulk({ config: config().config })

  const separator = within(bar()).getByRole('separator')
  const buttons = within(bar()).getAllByRole('button')
  const first = buttons[0] as HTMLElement
  const last = buttons[buttons.length - 1] as HTMLElement
  expect(first.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(last.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
})

it('#395 a common action has a tooltip that is its name', async () => {
  await renderBulk({ config: config().config })

  expect(
    await tooltipOf(within(bar()).getByRole('button', { name: 'Imprimir las marcadas' })),
  ).toBe('Imprimir las marcadas')
}, 15_000)

it('#395 an action gets the chosen ids; what it returns stays chosen', async () => {
  const act = vi.fn<(ids: string[]) => string[]>(() => ['m2'])
  const { onSelectedChange } = await renderBulk({ config: config(act).config })

  fireEvent.click(screen.getByRole('button', { name: 'Reenviar invitación' }))

  expect(act).toHaveBeenCalledExactlyOnceWith(['m1', 'm2'])
  expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith(['m2'])
})

it('#395 an action that returns nothing clears the selection', async () => {
  const { onSelectedChange } = await renderBulk({ config: config().config })

  fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))

  expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith([])
})

it('#395 a common action gets the chosen ids too', async () => {
  const common = vi.fn(() => undefined)
  await renderBulk({ config: config(vi.fn(), common).config })

  fireEvent.click(screen.getByRole('button', { name: 'Imprimir las marcadas' }))

  expect(common).toHaveBeenCalledExactlyOnceWith(['m1', 'm2'])
})

it('#395 there is no «Quitar selección» in the bar: the header checkbox does that', async () => {
  await renderBulk({ config: config().config })

  expect(screen.queryByRole('button', { name: 'Quitar selección' })).toBeNull()
})

it("#395 over a table the bar has the table's background and no band of its own", async () => {
  await renderBulk({ config: config().config })

  expect(bar().className).toContain('bg-surface')
  expect(bar().className).not.toMatch(/\bbg-muted\b/)
})

it('#395 the first count is announced: the status mounts empty and fills in', async () => {
  await renderBulk({ config: config().config })

  expect(within(bar()).getByRole('status').textContent).toBe('2 seleccionados')
})

it('#395 after an action that empties the bar with the focus in it, the page is asked to restore the focus', async () => {
  const onRestoreFocus = vi.fn()
  const { rerender } = await renderBulk({ config: config().config, onRestoreFocus })
  const remove = screen.getByRole('button', { name: 'Eliminar' })
  remove.focus()

  fireEvent.click(remove)
  rerender(
    <BulkBar
      config={config().config}
      labels={LABELS}
      selected={[]}
      onSelectedChange={vi.fn()}
      onRestoreFocus={onRestoreFocus}
    />,
  )

  expect(onRestoreFocus).toHaveBeenCalledTimes(1)
})

it('#395 an action that keeps ids does not own a later emptying (a new query)', async () => {
  const onRestoreFocus = vi.fn()
  const act = vi.fn<(ids: string[]) => string[]>(() => ['m2'])
  const { rerender } = await renderBulk({ config: config(act).config, onRestoreFocus })
  const invite = screen.getByRole('button', { name: 'Reenviar invitación' })
  invite.focus()
  fireEvent.click(invite)

  rerender(
    <BulkBar
      config={config(act).config}
      labels={LABELS}
      selected={[]}
      onSelectedChange={vi.fn()}
      onRestoreFocus={onRestoreFocus}
    />,
  )

  expect(onRestoreFocus).not.toHaveBeenCalled()
})
