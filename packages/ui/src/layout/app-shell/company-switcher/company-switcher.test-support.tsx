import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { type ComponentType, type MouseEvent, type ReactNode, useState } from 'react'
import { onTestFinished } from 'vitest'
import { AppShell } from '../app-shell'
import { LABELS } from '../test-support/_shared/fixtures.test-support'

// Ticket #447: the company switcher of the shell. It does not exist yet, so it is loaded at run time: a
// static import would stop the whole file and the type checker would reject it. The types below are the
// contract the tests rely on; the implementer turns the loader into a plain import and keeps them.
//
// The switcher knows nothing of the API: the app gives it the rows, already sorted, with the role already
// translated, and the texts. It is the company of the header: a menu button with «⌄» in the sidebar, the
// avatar alone on the rail (its menu opens beside it), and a disclosure that unfolds the rows inside the
// side menu of tablet and phone.

export type CompanySwitcherRow = {
  key: string
  name: string
  /** My role in it, as text («Propietario»); none for a company whose role did not arrive. */
  role?: string | undefined
  avatar: ReactNode
  /** `/c/<slug>`, or the company's own address when it lives on another origin. */
  href: string
  current?: boolean
  /** The app's router takes the click here; a click with a modifier key is the browser's. */
  onClick?: ((event: MouseEvent<HTMLAnchorElement>) => void) | undefined
}

export type CompanySwitcherLabels = {
  /** The name of the list: «Cambiar de empresa». */
  list: string
  /** The search box, from 8 companies: «Buscar empresa». */
  search: string
  /** No company matches the search: «Ninguna empresa coincide». */
  noMatch: string
  /** «No se han podido cargar tus empresas». */
  loadError: string
  /** «Reintentar». */
  retry: string
}

type CompanySwitcherProps = {
  avatar: ReactNode
  name: string
  /** «Northwind Logistics · Propietario», as the company link has today. */
  tooltip?: ReactNode
  labels: CompanySwitcherLabels
  /** Undefined while the list has not arrived. */
  rows?: CompanySwitcherRow[] | undefined
  loading?: boolean
  error?: boolean
  onRetry?: () => void
  /** The app asks for the list when the switcher opens, if it is not cached. */
  onOpenChange?: (open: boolean) => void
}

async function loadCompanySwitcher() {
  const path = './company-switcher'
  const module: { CompanySwitcher: ComponentType<CompanySwitcherProps> } = await import(
    /* @vite-ignore */ path
  )
  return module.CompanySwitcher
}

export const SWITCHER_LABELS: CompanySwitcherLabels = {
  list: 'Cambiar de empresa',
  search: 'Buscar empresa',
  noMatch: 'Ninguna empresa coincide',
  loadError: 'No se han podido cargar tus empresas',
  retry: 'Reintentar',
}

export const CURRENT = 'Northwind Logistics'

const row = (
  name: string,
  { role, current = false }: { role?: string; current?: boolean } = {},
): CompanySwitcherRow => {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return {
    key: slug,
    name,
    role,
    avatar: <span aria-hidden="true">{name.slice(0, 2).toUpperCase()}</span>,
    href: `/c/${slug}`,
    current,
  }
}

// As the app sorts them: alphabetical for the language. The current one is not the first.
export const ROWS: CompanySwitcherRow[] = [
  row('Clínica Norte', { role: 'Administrador' }),
  row(CURRENT, { role: 'Propietario', current: true }),
  row('Sol Bakery', { role: 'Miembro' }),
]

// Eight companies: the switcher shows its search box from here.
export const EIGHT: CompanySwitcherRow[] = [
  row('Ábaco Asesores', { role: 'Lector' }),
  row('Clínica Norte', { role: 'Administrador' }),
  row('Cooperativa Agrícola Ñandú', { role: 'Miembro' }),
  row('Hotel Ébano', { role: 'Miembro' }),
  row(CURRENT, { role: 'Propietario', current: true }),
  row('Panadería Sol', { role: 'Lector' }),
  row('Sol Bakery', { role: 'Miembro' }),
  row('Zeta Logística'),
]

export const SEVEN = EIGHT.filter((company) => company.name !== 'Hotel Ébano')

export type SwitcherOptions = Partial<CompanySwitcherProps> & { collapsed?: boolean }

function Harness({
  CompanySwitcher,
  collapsed: startCollapsed = false,
  ...props
}: SwitcherOptions & { CompanySwitcher: ComponentType<CompanySwitcherProps> }) {
  const [collapsed, setCollapsed] = useState(startCollapsed)

  return (
    <AppShell
      labels={LABELS}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      company={
        <CompanySwitcher
          avatar={<span aria-hidden="true">NL</span>}
          name={CURRENT}
          tooltip={`${props.name ?? CURRENT} · Propietario`}
          labels={SWITCHER_LABELS}
          rows={ROWS}
          {...props}
        />
      }
      nav={<a href="/c/northwind/x">Otra</a>}
      user={<button type="button">Ana</button>}
      topbar={<span>{props.name ?? CURRENT}</span>}
    >
      <p>Contenido</p>
    </AppShell>
  )
}

// The shell with the switcher as its company, as the app builds it; `update` gives it new props from the app.
export async function renderSwitcher(options: SwitcherOptions = {}) {
  const Switcher = await loadCompanySwitcher()
  const shell = (next = {}) => <Harness CompanySwitcher={Switcher} {...options} {...next} />
  const result = render(shell())
  return { ...result, update: (next: SwitcherOptions) => result.rerender(shell(next)) }
}

// What happened to the last click on a link: the switcher's own handlers run first (React listens at the
// root), then this listener sees whether the default (the browser's navigation) was left to the browser,
// and stops it, since jsdom does not navigate.
export function watchLinkClicks() {
  const clicks: { href: string | null; navigated: boolean }[] = []
  const listener = (event: Event) => {
    const link = (event.target as Element | null)?.closest?.('a')
    if (!link) return
    clicks.push({ href: link.getAttribute('href'), navigated: !event.defaultPrevented })
    event.preventDefault()
  }
  window.addEventListener('click', listener)
  onTestFinished(() => window.removeEventListener('click', listener))

  return clicks
}

// The sidebar's company button; the closed side menu holds no other.
export function companyButton(name: RegExp | string = new RegExp(CURRENT)) {
  const [button] = screen.getAllByRole('button', { name })
  if (!button) throw new Error(`no button named ${name}`)
  return button
}

export async function openWithKeyboard(key = 'Enter') {
  const button = companyButton()
  act(() => button.focus())
  fireEvent.keyDown(button, { key })
  const menu = await screen.findByRole('menu')
  return { button, menu }
}

// A mouse press as a browser sends it: jsdom has no PointerEvent, and Radix opens a menu on the press.
export function pressWithMouse(element: HTMLElement) {
  const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })
  Object.defineProperty(down, 'pointerType', { value: 'mouse' })
  act(() => {
    element.dispatchEvent(down)
  })
}

export const rowsOf = (menu: HTMLElement) => within(menu).getAllByRole('menuitemradio')
export const rowNamed = (menu: HTMLElement, name: string) =>
  within(menu).getByRole('menuitemradio', { name: new RegExp(name) })
