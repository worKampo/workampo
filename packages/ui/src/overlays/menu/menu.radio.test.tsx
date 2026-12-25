import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MenuItem } from './item/_shared/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu.content'
import { LANGUAGES } from './menu.test-support'
import { MenuTrigger } from './menu.trigger'
import { MenuSeparator } from './parts/_shared/menu-separator'
import { MenuRadioGroup } from './radio/_shared/menu-radio-group'
import { MenuRadioItem } from './radio/_shared/menu-radio-item'

async function renderLanguageMenu({
  onValueChange = () => {},
  busy,
}: {
  onValueChange?: (value: string) => void
  busy?: string
} = {}) {
  render(
    <Menu>
      <MenuTrigger>Ana</MenuTrigger>
      <MenuContent>
        <MenuRadioGroup label="Idioma" value="es" onValueChange={onValueChange}>
          {LANGUAGES.map(({ value, name }) => (
            <MenuRadioItem key={value} value={value} lang={value} busy={busy === value}>
              {name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem>Cerrar sesión</MenuItem>
      </MenuContent>
    </Menu>,
  )
  fireEvent.keyDown(screen.getByRole('button', { name: 'Ana' }), { key: 'Enter' })

  return screen.findByRole('menu')
}

it('@id:access-94-3 the radio group has a visible label and one menuitemradio per option, checked and with its lang', async () => {
  await renderLanguageMenu()

  const group = screen.getByRole('group', { name: 'Idioma' })
  expect(screen.getByText('Idioma')).toBeTruthy()
  const items = screen.getAllByRole('menuitemradio')
  expect(items.map((item) => item.textContent)).toEqual(['English', 'Español', 'Català'])
  expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
  expect(items.map((item) => item.getAttribute('lang'))).toEqual(['en', 'es', 'ca'])
  for (const item of items) expect(group.contains(item)).toBe(true)
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Cerrar sesión'])
})

it('@id:access-94-3 choosing an option reports its value', async () => {
  const onValueChange = vi.fn()
  await renderLanguageMenu({ onValueChange })

  fireEvent.click(screen.getByRole('menuitemradio', { name: 'English' }))

  expect(onValueChange).toHaveBeenCalledWith('en')
})

it('@id:access-94-3 a busy option is aria-busy and aria-disabled, keeps the menu open and does not report again', async () => {
  const onValueChange = vi.fn()
  await renderLanguageMenu({ onValueChange, busy: 'en' })
  const item = screen.getByRole('menuitemradio', { name: 'English' })

  fireEvent.click(item)

  expect(item.getAttribute('aria-busy')).toBe('true')
  expect(item.getAttribute('aria-disabled')).toBe('true')
  expect(onValueChange).not.toHaveBeenCalled()
  expect(screen.getByRole('menu')).toBeTruthy()
})

// docs/design/components.md, "Popover and menu": 44 px items on touch screens.
it('items and radio items are 44 px tall on a coarse pointer', async () => {
  await renderLanguageMenu()

  for (const item of [
    screen.getByRole('menuitem', { name: 'Cerrar sesión' }),
    screen.getByRole('menuitemradio', { name: 'English' }),
  ])
    expect(item.className).toMatch(/(^| )pointer-coarse:min-h-11( |$)/)
})

it('@id:companies-92-5 ArrowUp opens on the last item when it is a radio item', async () => {
  render(
    <Menu>
      <MenuTrigger>Ana</MenuTrigger>
      <MenuContent>
        <MenuItem>Profile</MenuItem>
        <MenuRadioGroup label="Idioma" value="es">
          {LANGUAGES.map(({ value, name }) => (
            <MenuRadioItem key={value} value={value}>
              {name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>,
  )
  const trigger = screen.getByRole('button', { name: 'Ana' })
  trigger.focus()

  fireEvent.keyDown(trigger, { key: 'ArrowUp' })

  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Català' })),
  )
})

it('the checked option is outlined in forced colours, where the check mark alone may not stand out (ticket 208)', async () => {
  await renderLanguageMenu()

  const checked = screen.getByRole('menuitemradio', { name: 'Español' })

  expect(checked.getAttribute('aria-checked')).toBe('true')
  const classes = checked.className.split(/\s+/)
  expect(classes).toContain('forced-colors:aria-checked:outline-solid')
})
