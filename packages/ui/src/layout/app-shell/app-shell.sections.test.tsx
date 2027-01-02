import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PlaceContext } from './app-shell.place-context'
import { NavSection } from './sections/_shared/nav-section/nav-section'
import {
  COMPANY_PAGES,
  clickWithMouse,
  LABELS,
  MEMORY_PREFIX,
  rail,
  tabTo,
  wait,
} from './test-support/_shared/fixtures.test-support'
import { renderShell } from './test-support/_shared/render.test-support'

// Ticket #446: the sections of the menu (Empresa and the ones that come), on a section of test pages.
// Peek: 300 ms in, 250 ms out, mouse only.

const IN = 300
const OUT = 250
const SCOPE = 'app:northwind:u1'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

const section = () => screen.getByRole('button', { name: 'Empresa' })
const expanded = () => section().getAttribute('aria-expanded')
const optionNames = () =>
  within(screen.getByRole('navigation', { name: 'Principal' }))
    .getAllByRole('link')
    .map((link) => link.textContent)
    .filter((text) => COMPANY_PAGES.some((page) => page === text))
const bar = (element: HTMLElement) =>
  ['after:border-e-3', 'after:border-ui'].every((name) =>
    element.className.split(/\s+/).includes(name),
  )
const remembered = () => JSON.parse(localStorage.getItem(`${MEMORY_PREFIX}${SCOPE}`) ?? '{}')

it('@id:companies-446-3 «Empresa» opens on a click and lists its pages in order', async () => {
  renderShell({ section: {} })
  expect(expanded()).toBe('false')

  fireEvent.click(section())

  expect(expanded()).toBe('true')
  expect(optionNames()).toEqual(['Ajustes', 'Estructura', 'Equipo', 'Roles', 'Historial'])
})

it('@id:companies-446-3 only the pages the person can open are listed', async () => {
  renderShell({ section: { pages: ['Ajustes', 'Equipo'] } })

  fireEvent.click(section())

  expect(optionNames()).toEqual(['Ajustes', 'Equipo'])
})

it('@id:companies-446-2 a section with nothing the person can open is not drawn, and the top row stays', async () => {
  renderShell({ section: { pages: [] } })

  expect(screen.queryByRole('button', { name: 'Empresa' })).toBeNull()
  expect(screen.queryByText('Empresa')).toBeNull()
  expect(screen.getByRole('link', { name: 'Inicio' })).toBeTruthy()
})

it('@id:companies-446-3 a section is a button that does not navigate, its options carry only text, and closed they are out of reach', async () => {
  renderShell({ section: {} })

  expect(section().tagName).toBe('BUTTON')
  expect(section().hasAttribute('href')).toBe(false)
  expect(section().querySelectorAll('svg').length).toBeGreaterThanOrEqual(2)
  expect(screen.queryByRole('link', { name: 'Ajustes' })).toBeNull()
  fireEvent.click(section())
  expect(screen.getByRole('link', { name: 'Ajustes' }).querySelector('svg')).toBeNull()
  fireEvent.click(section())

  await waitFor(() => expect(screen.queryByRole('link', { name: 'Ajustes' })).toBeNull())
})

it('@id:companies-446-3 the section that holds the current page is open, with the page marked', async () => {
  renderShell({ section: { current: 'Equipo' } })

  expect(expanded()).toBe('true')
  expect(screen.getByRole('link', { name: 'Equipo' }).getAttribute('aria-current')).toBe('page')
  expect(bar(screen.getByRole('link', { name: 'Equipo' }))).toBe(true)
  expect(bar(section())).toBe(false)
})

it('@id:companies-446-5 closed with a click, the section holds the bar of the current page, and opened it goes back to the option', async () => {
  renderShell({ section: { current: 'Equipo' } })

  fireEvent.click(section())

  expect(expanded()).toBe('false')
  expect(bar(section())).toBe(true)
  fireEvent.click(section())
  expect(bar(section())).toBe(false)
  expect(bar(screen.getByRole('link', { name: 'Equipo' }))).toBe(true)
})

it('@id:companies-446-5 a section that holds no current page, closed, has no bar', async () => {
  renderShell({ section: {} })

  expect(bar(section())).toBe(false)
})

it('@id:companies-446-5 a mouse resting 300 ms on a closed section unfolds it, and leaving folds it 250 ms later', async () => {
  vi.useFakeTimers()
  renderShell({ section: {} })

  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN - 1)
  expect(expanded()).toBe('false')
  wait(1)
  expect(expanded()).toBe('true')
  fireEvent.pointerLeave(section(), { pointerType: 'mouse' })
  wait(OUT - 1)
  expect(expanded()).toBe('true')
  wait(1)

  expect(expanded()).toBe('false')
})

it('@id:companies-446-5 moving from the section to its options keeps it open, and leaving them folds it', async () => {
  vi.useFakeTimers()
  renderShell({ section: {} })
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)
  const option = screen.getByRole('link', { name: 'Ajustes' })

  fireEvent.pointerLeave(section(), { pointerType: 'mouse', relatedTarget: option })
  fireEvent.pointerEnter(option, { pointerType: 'mouse' })
  wait(OUT * 4)
  expect(expanded()).toBe('true')
  fireEvent.pointerLeave(option, { pointerType: 'mouse', relatedTarget: document.body })
  wait(OUT)

  expect(expanded()).toBe('false')
})

it('@id:companies-446-5 a touch or the keyboard focus never peeks', async () => {
  vi.useFakeTimers()
  renderShell({ section: {} })

  fireEvent.pointerEnter(section(), { pointerType: 'touch' })
  wait(IN * 3)
  expect(expanded()).toBe('false')
  fireEvent.focus(section())
  wait(IN * 3)

  expect(expanded()).toBe('false')
})

it('@id:companies-446-5 a click on a peeking section leaves it open after the mouse leaves', async () => {
  vi.useFakeTimers()
  renderShell({ section: {} })
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)
  expect(expanded()).toBe('true')

  clickWithMouse(section())
  fireEvent.pointerLeave(section(), { pointerType: 'mouse' })
  wait(OUT * 4)

  expect(expanded()).toBe('true')
})

it('@id:companies-446-5 a closed section with the current page, peeking, moves the bar back to its option', async () => {
  vi.useFakeTimers()
  renderShell({ section: { current: 'Equipo' } })
  clickWithMouse(section())
  expect(bar(section())).toBe(true)

  fireEvent.pointerLeave(section(), { pointerType: 'mouse' })
  wait(OUT * 4)
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)

  expect(expanded()).toBe('true')
  expect(bar(section())).toBe(false)
  expect(bar(screen.getByRole('link', { name: 'Equipo' }))).toBe(true)
})

it('@id:companies-446-5 leaving the page while a peek is pending raises nothing', async () => {
  vi.useFakeTimers()
  const errors = vi.spyOn(console, 'error')
  const { unmount } = renderShell({ section: {} })
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })

  unmount()
  wait(IN * 3)

  expect(errors).not.toHaveBeenCalled()
})

it('@id:companies-446-5 a click that opens a section is remembered for the next page and the next visit', async () => {
  const first = renderShell({ section: {}, memoryScope: SCOPE })

  fireEvent.click(section())
  expect(remembered().open).toEqual({ company: true })
  first.unmount()
  renderShell({ section: { current: 'Equipo' }, memoryScope: SCOPE })

  expect(expanded()).toBe('true')
})

it('@id:companies-446-5 a click that closes the section of the current page is remembered too', async () => {
  const first = renderShell({
    section: { current: 'Equipo' },
    memoryScope: SCOPE,
  })

  fireEvent.click(section())
  first.unmount()
  renderShell({ section: { current: 'Equipo' }, memoryScope: SCOPE })

  expect(remembered().open).toEqual({ company: false })
  expect(expanded()).toBe('false')
  expect(bar(section())).toBe(true)
})

it('@id:companies-446-5 a peek is not saved', async () => {
  vi.useFakeTimers()
  renderShell({ section: {}, memoryScope: SCOPE })

  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)
  expect(expanded()).toBe('true')
  fireEvent.pointerLeave(section(), { pointerType: 'mouse' })
  wait(OUT)

  expect(remembered().open ?? {}).toEqual({})
})

it('@id:companies-446-3 on the rail a section is a link to its first option', async () => {
  renderShell({ collapsed: true, section: {} })

  const link = within(rail()).getByRole('link', { name: 'Empresa' })

  expect(link.getAttribute('href')).toBe('/c/northwind/ajustes')
  expect(within(rail()).queryByRole('button', { name: 'Empresa' })).toBeNull()
})

it('@id:companies-830-4 on the rail the link goes to the option the section opens, wherever it is', () => {
  render(
    <PlaceContext value={{ rail: true, menu: false }}>
      <NavSection
        id="company"
        icon={null}
        label="Empresa"
        options={[
          { href: '/settings', label: 'Configuración' },
          { href: '/structure', label: 'Estructura', landing: true },
        ]}
      />
    </PlaceContext>,
  )

  expect(screen.getByRole('link', { name: 'Empresa' }).getAttribute('href')).toBe('/structure')
})

it('@id:companies-446-3 on the rail the link goes to the first page the person can open', async () => {
  renderShell({ collapsed: true, section: { pages: ['Equipo', 'Roles'] } })

  expect(within(rail()).getByRole('link', { name: 'Empresa' }).getAttribute('href')).toBe(
    '/c/northwind/equipo',
  )
})

it('the options unfold and fold with the token of what opens inside the page, and only with motion', async () => {
  renderShell({ section: { current: 'Equipo' } })
  const option = screen.getByRole('link', { name: 'Equipo' })
  const classes: string[] = []
  for (let node = option.parentElement; node && node.tagName !== 'NAV'; node = node.parentElement)
    classes.push(...node.className.split(/\s+/))
  const moving = classes.filter((name) => /(^|:)(transition|duration-|animate-|ease-)/.test(name))
  expect(classes).toContain('nav-section-fold')
  for (const name of moving) expect(name).toContain('motion-safe:')
  // The fold's transition is in styles.css, inside prefers-reduced-motion: no-preference, with --motion-section.
})

const MOVING = /(^|:)(transition|duration-|animate-)/
const motionClasses = (root: HTMLElement) =>
  [root, ...root.querySelectorAll<HTMLElement>('*')].flatMap((node) =>
    (node.getAttribute('class') ?? '').split(/\s+/).filter((name) => MOVING.test(name)),
  )

it('releasing or pinning the menu adds no animation or transition class: it changes at once', async () => {
  vi.useFakeTimers()
  renderShell()
  const before = motionClasses(rail())

  fireEvent.click(screen.getByRole('button', { name: LABELS.unpin }))
  const released = motionClasses(rail())
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(IN)
  fireEvent.click(screen.getByRole('button', { name: LABELS.pin }))
  const pinned = motionClasses(rail())

  expect(released.filter((name) => !before.includes(name))).toEqual([])
  expect(pinned.filter((name) => !before.includes(name))).toEqual([])
})

it('@id:companies-446-5 a peek ends when the sidebar folds to the rail, so it does not come back open', async () => {
  vi.useFakeTimers()
  renderShell({ collapsed: true, section: {} })
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(IN)
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)
  expect(expanded()).toBe('true')

  fireEvent.keyDown(section(), { key: 'Escape' })
  fireEvent.pointerLeave(rail(), { pointerType: 'mouse' })
  wait(IN)
  fireEvent.pointerEnter(rail(), { pointerType: 'mouse' })
  wait(IN)

  expect(expanded()).toBe('false')
})

// jsdom does not know `:focus-visible`: the browser's answer is that keyboard focus matches and a mouse click's does not.
const focusVisible = (visible: boolean) => {
  const matches = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
    return selector === ':focus-visible' ? visible : matches.call(this, selector)
  })
}

it('@id:companies-446-5 a mouse-focused option does not hold the peek: it folds after the pointer leaves', async () => {
  vi.useFakeTimers()
  focusVisible(false)
  renderShell({ section: {}, memoryScope: SCOPE })
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)
  const option = screen.getByRole('link', { name: 'Ajustes' })
  fireEvent.pointerDown(option, { pointerType: 'mouse', button: 0 })
  fireEvent.mouseDown(option)
  act(() => option.focus())

  fireEvent.pointerLeave(section(), { pointerType: 'mouse', relatedTarget: document.body })
  wait(OUT)

  expect(expanded()).toBe('false')
})

it('@id:companies-446-5 while keyboard focus is on an option the peek stays after the pointer leaves, and folds when the focus leaves', async () => {
  vi.useFakeTimers()
  focusVisible(true)
  renderShell({ section: {}, memoryScope: SCOPE })
  fireEvent.pointerEnter(section(), { pointerType: 'mouse' })
  wait(IN)
  const option = screen.getByRole('link', { name: 'Ajustes' })
  tabTo(option)

  fireEvent.pointerLeave(section(), { pointerType: 'mouse', relatedTarget: document.body })
  wait(OUT * 4)
  expect(expanded()).toBe('true')
  expect(option.isConnected).toBe(true)
  expect(document.activeElement).toBe(option)
  tabTo(screen.getByRole('link', { name: 'Otra' }))
  wait(OUT)

  expect(expanded()).toBe('false')
  expect(remembered().open).toBeUndefined()
})

it('@id:companies-446-5 the focus stays on the section when the rail unfolds on it, and goes back to its link when Esc folds it', async () => {
  renderShell({ collapsed: true, section: {} })
  const link = within(rail()).getByRole('link', { name: 'Empresa' })

  tabTo(link)
  expect(document.activeElement).toBe(section())

  fireEvent.keyDown(section(), { key: 'Escape' })
  expect(document.activeElement).toBe(within(rail()).getByRole('link', { name: 'Empresa' }))
})
