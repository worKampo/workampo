import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, onTestFinished, vi } from 'vitest'
import { MenuItem } from './item/_shared/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu.content'
import { MenuScope } from './menu.scope'
import { LANGUAGES } from './menu.test-support'
import { MenuTrigger } from './menu.trigger'
import { MenuHeader } from './parts/_shared/menu-header'
import { MenuSeparator } from './parts/_shared/menu-separator'
import { MenuRadioGroup } from './radio/_shared/menu-radio-group'
import { MenuRadioItem } from './radio/_shared/menu-radio-item'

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
