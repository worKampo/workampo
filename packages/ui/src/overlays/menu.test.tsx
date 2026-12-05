import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, onTestFinished, vi } from 'vitest'
import {
  Menu,
  MenuContent,
  MenuHeader,
  MenuItem,
  MenuLabel,
  MenuLink,
  MenuRadioGroup,
  MenuRadioItem,
  MenuScope,
  MenuSeparator,
  MenuTag,
  MenuTrigger,
} from './menu'

async function renderAccountMenu({ onSignOut = () => {}, busy = false } = {}) {
  render(
    <Menu>
      <MenuTrigger aria-label="Cuenta: Ana">Ana</MenuTrigger>
      <MenuContent>
        <MenuHeader>Ana · ana@example.com</MenuHeader>
        <MenuSeparator />
        <MenuItem onSelect={onSignOut}>Profile</MenuItem>
        <MenuItem onSelect={onSignOut} busy={busy}>
          Cerrar sesión
        </MenuItem>
      </MenuContent>
    </Menu>,
  )

  return screen.getByRole('button', { name: 'Cuenta: Ana' })
}

it('@id:companies-92-5 Enter opens the menu on its first item and Esc closes it back on the trigger', async () => {
  const trigger = await renderAccountMenu()
  trigger.focus()

  fireEvent.keyDown(trigger, { key: 'Enter' })

  const menu = await screen.findByRole('menu')
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Profile' })),
  )
  fireEvent.keyDown(menu, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  expect(document.activeElement).toBe(trigger)
})

it('@id:companies-92-5 ArrowUp opens the menu on its last item', async () => {
  const trigger = await renderAccountMenu()
  trigger.focus()

  fireEvent.keyDown(trigger, { key: 'ArrowUp' })

  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Cerrar sesión' })),
  )
})

it('@id:companies-92-5 the header is not an item and the separator divides it from the items', async () => {
  const trigger = await renderAccountMenu()

  fireEvent.keyDown(trigger, { key: 'Enter' })

  await screen.findByRole('menu')
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
    'Profile',
    'Cerrar sesión',
  ])
  expect(screen.getByText('Ana · ana@example.com')).toBeTruthy()
  expect(screen.getByRole('separator')).toBeTruthy()
})

it('@id:companies-92-5 a busy item is aria-disabled, keeps the menu open and does not run again', async () => {
  const onSignOut = vi.fn()
  const trigger = await renderAccountMenu({ onSignOut, busy: true })
  fireEvent.keyDown(trigger, { key: 'Enter' })
  const item = await screen.findByRole('menuitem', { name: 'Cerrar sesión' })

  fireEvent.click(item)

  expect(item.getAttribute('aria-disabled')).toBe('true')
  expect(onSignOut).not.toHaveBeenCalled()
  expect(screen.getByRole('menu')).toBeTruthy()
})

it('@id:companies-92-5 the menu does not lock the page behind, and a press outside closes it', async () => {
  const trigger = await renderAccountMenu()
  fireEvent.keyDown(trigger, { key: 'Enter' })
  await screen.findByRole('menu')

  expect(document.body.hasAttribute('data-scroll-locked')).toBe(false)
  expect(document.body.style.pointerEvents).toBe('')
  fireEvent.pointerDown(document.body)

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
})

// showModal makes everything outside the side menu's <dialog> inert, a menu portalled to body included.
it('@id:companies-196-2 inside the side menu of the shell the content is portalled into its dialog', async () => {
  const dialog = document.body.appendChild(document.createElement('dialog'))
  dialog.open = true
  onTestFinished(() => dialog.remove())
  render(
    <MenuScope container={dialog}>
      <Menu>
        <MenuTrigger>Ana</MenuTrigger>
        <MenuContent>
          <MenuItem>Cerrar sesión</MenuItem>
        </MenuContent>
      </Menu>
    </MenuScope>,
  )

  fireEvent.keyDown(screen.getByRole('button', { name: 'Ana' }), { key: 'Enter' })

  expect(dialog.contains(await screen.findByRole('menu'))).toBe(true)
})

it('@id:companies-196-1 the shell learns when a menu inside it opens and closes', async () => {
  const onOpenChange = vi.fn()
  render(
    <MenuScope onOpenChange={onOpenChange}>
      <Menu>
        <MenuTrigger>Ana</MenuTrigger>
        <MenuContent>
          <MenuItem>Cerrar sesión</MenuItem>
        </MenuContent>
      </Menu>
    </MenuScope>,
  )

  fireEvent.keyDown(screen.getByRole('button', { name: 'Ana' }), { key: 'Enter' })
  fireEvent.keyDown(await screen.findByRole('menu'), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

  expect(onOpenChange.mock.calls).toEqual([[true], [false]])
})

const LANGUAGES = [
  { value: 'en', name: 'English' },
  { value: 'es', name: 'Español' },
  { value: 'ca', name: 'Català' },
]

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
    expect(item.className).toMatch(/(^| )pointer-coarse:h-11( |$)/)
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

it('@id:companies-266-3 a link item opens in its own tab without handing over the opener', async () => {
  render(
    <Menu>
      <MenuTrigger aria-label="Sobre">Sobre</MenuTrigger>
      <MenuContent>
        <MenuLabel>Legal</MenuLabel>
        <MenuLink href="/es/docs/changelog">Novedades</MenuLink>
        <MenuItem disabled>
          Ayuda
          <MenuTag>Próximamente</MenuTag>
        </MenuItem>
      </MenuContent>
    </Menu>,
  )
  fireEvent.keyDown(screen.getByRole('button', { name: 'Sobre' }), { key: 'Enter' })

  const link = await screen.findByRole('menuitem', { name: 'Novedades' })
  expect(link.getAttribute('href')).toBe('/es/docs/changelog')
  expect(link.getAttribute('target')).toBe('_blank')
  expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  const soon = screen.getByRole('menuitem', { name: /Ayuda/ })
  expect(soon.getAttribute('aria-disabled')).toBe('true')
  expect(soon.textContent).toContain('Próximamente')
  expect(screen.getByText('Legal').getAttribute('role')).not.toBe('menuitem')
})
