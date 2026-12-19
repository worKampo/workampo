import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Field } from '../field'
import {
  avatarOf,
  avatarText,
  closed,
  GENERIC,
  LABELS,
  loadUnitPicker,
  openWithKeyboard,
  pickerButton,
  ROOT_ONLY,
  renderPicker,
  rowNamed,
  rowsOf,
  TREE,
} from './unit-picker.test-support'

// Ticket #407, first wave: the button, the list and the value (B1, B2, B9, B10), then the Field.
it.fails('B1 the button is a type=button that opens a menu, named by its default text: the path', async () => {
  await renderPicker({ value: 'bilbao' })

  const button = pickerButton()
  expect(button.tagName).toBe('BUTTON')
  expect(button.getAttribute('type')).toBe('button')
  expect(button.textContent).toContain('Northwind Logistics › Norte › Almacén Bilbao')
  expect(button.querySelector('[data-kind="company"]')).not.toBeNull()
})

it.fails('B1 the default text of the root is its name, and buttonLabel replaces it', async () => {
  const first = await renderPicker({ value: 'root' })
  expect(pickerButton().textContent).toContain('Northwind Logistics')
  expect(pickerButton().textContent).not.toContain('Toda la empresa')
  first.unmount()

  await renderPicker({
    value: 'root',
    buttonLabel: (option) => `${option.name} (toda la empresa)`,
  })
  expect(pickerButton().textContent).toContain('Northwind Logistics (toda la empresa)')
})

it.fails('B2 the list is a menu with a search box first and a radio group named by the search label', async () => {
  await renderPicker({ value: 'norte' })

  const { menu } = await openWithKeyboard()

  const search = within(menu).getByRole('searchbox', { name: LABELS.search })
  const group = within(menu).getByRole('group', { name: LABELS.search })
  expect(search.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(rowsOf(menu).every((row) => group.contains(row))).toBe(true)
})

it.fails('B2 each row has its company avatar, name and note, and only the chosen one is checked', async () => {
  await renderPicker({ value: 'norte' })
  const { menu } = await openWithKeyboard()

  const root = rowNamed(menu, 'Northwind Logistics')
  expect(root.textContent).toContain('Toda la empresa')
  expect(avatarOf(root)).toBe(avatarText('Northwind Logistics'))
  expect(rowsOf(menu).map((row) => row.getAttribute('aria-checked'))).toEqual([
    'false',
    'true',
    'false',
  ])
})

it.fails('B2 avatarName gives the row its avatar, and the name stays the text', async () => {
  await renderPicker({ options: [GENERIC, ...TREE.slice(0, 2)], value: 'all' })
  const { menu } = await openWithKeyboard()

  const row = rowNamed(menu, 'Toda la finca')
  expect(avatarOf(row)).toBe(avatarText('Finca El Robledal'))
  expect(row.textContent).toContain('Toda la finca')
})

it.fails('B2 choosing a row calls onChange with its id, closes, and gives the focus back to the button', async () => {
  const { onChange } = await renderPicker({ value: 'norte' })
  const { button, menu } = await openWithKeyboard()

  fireEvent.click(rowNamed(menu, 'Sur'))

  expect(onChange).toHaveBeenCalledExactlyOnceWith('sur')
  await closed()
  await waitFor(() => expect(document.activeElement).toBe(button))
  expect(button.textContent).toContain('Sur')
})

it.fails('B2 Escape and a press outside close without calling onChange, with the focus on the button', async () => {
  const { onChange } = await renderPicker({ value: 'norte' })
  const { button, menu } = await openWithKeyboard()

  fireEvent.keyDown(within(menu).getByRole('searchbox'), { key: 'Escape' })
  await closed()
  expect(document.activeElement).toBe(button)

  await openWithKeyboard()
  fireEvent.pointerDown(document.body)
  await closed()
  expect(onChange).not.toHaveBeenCalled()
})

it.fails('B9 without a value the button shows the placeholder with no avatar, and no row is checked', async () => {
  await renderPicker({ value: undefined, placeholder: 'Elige un lugar' })

  const button = pickerButton()
  expect(button.textContent).toContain('Elige un lugar')
  expect(button.querySelector('[data-kind="company"]')).toBeNull()
  const { menu } = await openWithKeyboard()
  expect(rowsOf(menu).some((row) => row.getAttribute('aria-checked') === 'true')).toBe(false)
})

it.fails('B9 without a value nor placeholder the button text is empty', async () => {
  await renderPicker({ value: undefined })

  expect(pickerButton().textContent?.trim()).toBe('')
})

it.fails('B10 it shows only the options it receives, and a list of one is just the root', async () => {
  await renderPicker({ options: ROOT_ONLY, value: 'root' })

  const { menu } = await openWithKeyboard()

  expect(rowsOf(menu)).toHaveLength(1)
  expect(within(menu).queryAllByRole('button')).toHaveLength(0)
  expect(within(menu).queryByText('Norte')).toBeNull()
  expect(rowsOf(menu)[0]?.getAttribute('aria-expanded')).toBeNull()
})

it.fails('B10 a unit left out by the caller is nowhere, not even greyed', async () => {
  const options = TREE.filter(
    (option) => option.id !== 'norte' && option.id !== 'bilbao' && option.id !== 'muelle',
  )
  await renderPicker({ options, value: 'sur' })

  const { menu } = await openWithKeyboard()

  expect(menu.textContent).not.toContain('Norte')
  expect(menu.textContent).not.toContain('Muelle')
  expect(rowsOf(menu).some((row) => row.getAttribute('aria-disabled') === 'true')).toBe(false)
})

it.fails('B1 chip: the aria-label names the button, and a generic option shows the pin, not the avatar', async () => {
  await renderPicker({
    options: [GENERIC, ...TREE.slice(0, 2)],
    value: 'all',
    variant: 'chip',
    'aria-label': 'Ámbito: Toda la finca. Cambiar',
    tooltip: 'Ver solo un lugar',
  })

  const button = screen.getByRole('button', { name: 'Ámbito: Toda la finca. Cambiar' })
  expect(button).toBe(pickerButton())
  expect(button.textContent).toContain('Toda la finca')
  expect(button.querySelector('svg')).not.toBeNull()
  expect(button.querySelector('[data-kind="company"]')).toBeNull()
})

it.fails('B1 chip: a real place shows its avatar', async () => {
  await renderPicker({ variant: 'chip', value: 'norte', 'aria-label': 'Ámbito: Norte. Cambiar' })

  expect(pickerButton().querySelector('[data-kind="company"]')).not.toBeNull()
})

async function renderField(props: { error?: string; help?: string } = {}) {
  const UnitPicker = await loadUnitPicker()
  return render(
    <Field label="Dentro de" help={props.help} error={props.error}>
      {(control) => (
        <UnitPicker
          {...control}
          options={TREE}
          labels={LABELS}
          value="muelle"
          onChange={() => {}}
        />
      )}
    </Field>,
  )
}

it.fails('B1 in a Field the label names the button and the help is linked', async () => {
  await renderField({ help: 'Elige dónde va la unidad.' })

  const button = screen.getByLabelText('Dentro de')
  expect(button).toBe(pickerButton())
  expect(button.getAttribute('aria-invalid')).toBeNull()
  const help = document.getElementById(button.getAttribute('aria-describedby') ?? '')
  expect(help?.textContent).toContain('Elige dónde va la unidad.')
})

it.fails('B1 in a Field the error is linked and the button is invalid', async () => {
  await renderField({ help: 'Ayuda', error: 'Elige una unidad.' })

  const button = screen.getByLabelText('Dentro de')
  expect(button).toBe(pickerButton())
  expect(button.getAttribute('aria-invalid')).toBe('true')
  const message = document.getElementById(button.getAttribute('aria-describedby') ?? '')
  expect(message?.textContent).toContain('Elige una unidad.')
})
