import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, onTestFinished, vi } from 'vitest'
import { MenuItem } from './item/menu-item'
import { MenuLink } from './item/menu-link'
import { Menu } from './menu'
import { MenuContent } from './menu-content'
import { MenuScope } from './menu-scope'
import { MenuTrigger } from './menu-trigger'
import { MenuHeader } from './parts/menu-header'
import { MenuLabel } from './parts/menu-label'
import { MenuSeparator } from './parts/menu-separator'
import { MenuTag } from './parts/menu-tag'
import { MenuRadioGroup } from './radio/menu-radio-group'
import { MenuRadioItem } from './radio/menu-radio-item'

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

it('E1 a link item opens in its own tab without handing over the opener', async () => {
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

// First wave of #279: the row layout does not exist yet, so its props go through spreads (no excess-property
// check). T5 writes them as plain props and the `it.fails` as `it`. Contract: `MenuRadioGroup row` lays its
// options in a line with a visible label on the left; a `MenuRadioItem` shows its code, `aria-label` is its
// name and its `tooltip` equals that name.
const row = { row: true }
const THEMES = [
  { value: 'light', name: 'Claro' },
  { value: 'dark', name: 'Oscuro' },
  { value: 'system', name: 'Como el sistema' },
]

async function renderRowMenu({
  onLanguage = () => {},
  onTheme = () => {},
  busy,
}: {
  onLanguage?: (value: string) => void
  onTheme?: (value: string) => void
  busy?: string
} = {}) {
  render(
    <Menu>
      <MenuTrigger>Ana</MenuTrigger>
      <MenuContent>
        <MenuRadioGroup label="Idioma" value="es" onValueChange={onLanguage} {...row}>
          {LANGUAGES.map(({ value, name }) => (
            <MenuRadioItem
              key={value}
              value={value}
              lang={value}
              aria-label={name}
              busy={busy === value}
              {...{ tooltip: name }}
            >
              {value.toUpperCase()}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuRadioGroup label="Tema" value="system" onValueChange={onTheme} {...row}>
          {THEMES.map(({ value, name }) => (
            <MenuRadioItem key={value} value={value} aria-label={name} {...{ tooltip: name }}>
              {value}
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

const focused = () => document.activeElement?.getAttribute('aria-label')

it('@id:companies-279-1 a row group is a labelled group of menuitemradio options named by their language, showing their code', async () => {
  await renderRowMenu()

  const group = screen.getByRole('group', { name: 'Idioma' })
  const items = screen.getAllByRole('menuitemradio', { name: /English|Español|Català/ })
  expect(items.map((item) => item.textContent)).toEqual(['EN', 'ES', 'CA'])
  expect(items.map((item) => item.getAttribute('lang'))).toEqual(['en', 'es', 'ca'])
  expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
  for (const item of items) expect(group.contains(item)).toBe(true)
  expect(screen.getByRole('group', { name: 'Tema' })).toBeTruthy()
  expect(group.className).not.toMatch(/(^| )flex-col( |$)/)
  expect(group.className).toMatch(/(^| )(flex|inline-flex|grid)( |$)/)
})

it('@id:companies-279-1 ArrowDown goes through every option, ArrowLeft and ArrowRight move inside the group', async () => {
  await renderRowMenu()
  const english = screen.getByRole('menuitemradio', { name: 'English' })
  english.focus()

  fireEvent.keyDown(english, { key: 'ArrowDown' })
  expect(focused()).toBe('Español')
  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' })
  expect(focused()).toBe('Català')
  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' })
  expect(focused()).toBe('Claro')

  fireEvent.keyDown(screen.getByRole('menuitemradio', { name: 'Español' }), { key: 'ArrowRight' })
  expect(focused()).toBe('Català')
  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' })
  expect(focused()).toBe('Español')
  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' })
  expect(focused()).toBe('English')
})

it('@id:companies-279-1 arrows never leave the group sideways', async () => {
  await renderRowMenu()
  const catalan = screen.getByRole('menuitemradio', { name: 'Català' })
  catalan.focus()

  fireEvent.keyDown(catalan, { key: 'ArrowRight' })

  const group = screen.getByRole('group', { name: 'Idioma' })
  expect(group.contains(document.activeElement)).toBe(true)
  const dark = screen.getByRole('menuitemradio', { name: 'Oscuro' })
  fireEvent.keyDown(dark, { key: 'ArrowLeft' })
  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' })
  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' })
  expect(screen.getByRole('group', { name: 'Tema' }).contains(document.activeElement)).toBe(true)
})

it('@id:companies-279-1 Enter and Space choose an option and the menu stays open', async () => {
  const onLanguage = vi.fn()
  await renderRowMenu({ onLanguage })
  const english = screen.getByRole('menuitemradio', { name: 'English' })
  english.focus()

  fireEvent.keyDown(english, { key: 'Enter' })
  fireEvent.keyDown(english, { key: ' ' })

  expect(onLanguage).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('menu')).toBeTruthy()
  // Neither the pointer closes it: the settings are changed with the menu open.
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Català' }))
  expect(screen.getByRole('menu')).toBeTruthy()
})

it('@id:companies-279-1 a focused option shows a tooltip equal to its name', async () => {
  await renderRowMenu()

  fireEvent.focus(screen.getByRole('menuitemradio', { name: 'Como el sistema' }))

  expect((await screen.findByRole('tooltip')).textContent).toBe('Como el sistema')
})

it('@id:companies-279-1 a busy option of a row group is aria-busy, shows a spinner and keeps the menu open', async () => {
  const onLanguage = vi.fn()
  await renderRowMenu({ onLanguage, busy: 'en' })
  const english = screen.getByRole('menuitemradio', { name: 'English' })

  fireEvent.click(english)

  expect(english.getAttribute('aria-busy')).toBe('true')
  expect(english.getAttribute('aria-disabled')).toBe('true')
  expect(english.querySelector('svg, [role="progressbar"]')).not.toBeNull()
  expect(onLanguage).not.toHaveBeenCalled()
  expect(screen.getByRole('menu')).toBeTruthy()
})

it('ArrowDown and ArrowUp leave a busy option for the next and previous ones, not for the ends', async () => {
  await renderRowMenu({ busy: 'es' })
  const spanish = screen.getByRole('menuitemradio', { name: 'Español' })
  spanish.focus()

  fireEvent.keyDown(spanish, { key: 'ArrowDown' })
  expect(focused()).toBe('Català')

  spanish.focus()
  fireEvent.keyDown(spanish, { key: 'ArrowUp' })
  expect(focused()).toBe('English')
})

it('the focus ring of a row option shows: outline-none must not win over focus-visible', async () => {
  await renderRowMenu()

  const classes = screen.getByRole('menuitemradio', { name: 'English' }).className.split(/\s+/)

  expect(classes).toContain('focus-visible:outline-solid')
})

it('a header with an avatar shows the name and the secondary line, each following its own direction', async () => {
  render(
    <Menu open>
      <MenuTrigger>Ana</MenuTrigger>
      <MenuContent>
        <MenuHeader avatar={<i>A</i>} secondary="ana@example.com">
          Ana Pérez
        </MenuHeader>
      </MenuContent>
    </Menu>,
  )

  expect((await screen.findByText('Ana Pérez')).getAttribute('dir')).toBe('auto')
  expect(screen.getByText('ana@example.com').getAttribute('dir')).toBe('auto')
})

it('a row option tooltip portals into the scope container, so a modal dialog shows it', async () => {
  const dialog = document.body.appendChild(document.createElement('dialog'))
  dialog.open = true
  onTestFinished(() => dialog.remove())
  render(
    <MenuScope container={dialog}>
      <Menu open>
        <MenuTrigger>Ana</MenuTrigger>
        <MenuContent>
          <MenuRadioGroup label="Tema" value="system" {...row}>
            <MenuRadioItem value="light" aria-label="Claro" {...{ tooltip: 'Claro' }}>
              light
            </MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
    </MenuScope>,
  )

  fireEvent.focus(await screen.findByRole('menuitemradio', { name: 'Claro' }))

  expect(dialog.contains(await screen.findByRole('tooltip'))).toBe(true)
})

it('a row option opens its tooltip above it and a busy one keeps its label', async () => {
  await renderRowMenu({ busy: 'en' })

  fireEvent.focus(screen.getByRole('menuitemradio', { name: 'Como el sistema' }))

  expect((await screen.findByRole('tooltip')).closest('[data-side="top"]')).not.toBeNull()
  expect(screen.getByRole('menuitemradio', { name: 'English' }).textContent).toBe('EN')
})
