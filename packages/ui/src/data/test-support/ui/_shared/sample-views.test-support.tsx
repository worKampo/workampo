import { fireEvent, screen, within } from '@testing-library/react'
import type { DataListProps } from '../../../data-list/data-list.types'
import { renderRoute } from '../../../toolbar/_shared/toolbar.test-support'
import { LABELS } from '../../_shared/labels.test-support'
import { VIEW_LABELS } from '../../_shared/view-labels.test-support'
import { type Member, memberConfig } from './sample.test-support'

// «Miembros» with predefined views (#396), drawn as the page of a route so a test starts on a view by its URL.
export const ALL = 'Todos los miembros'

export const VIEWS = [
  { id: 'all', label: ALL, set: {} },
  { id: 'inactive', label: 'Inactivos', set: { active: ['no'] }, value: 9 },
  { id: 'admins', label: 'Administradores de baja', set: { role: ['admin'], active: ['no'] } },
]

type Over = NonNullable<Parameters<typeof memberConfig>[0]>

export const viewsConfig = (over: Over = {}) =>
  memberConfig({ noun: { ...memberConfig().noun, all: ALL }, views: VIEWS, ...over })

export const mount = (
  search: Record<string, unknown> = {},
  { config = viewsConfig(), ...extra }: Partial<DataListProps<Member>> = {},
) => renderRoute(search, { config, labels: { ...LABELS, ...VIEW_LABELS }, ...extra })

export const button = (name: string) => screen.queryByRole('button', { name })
export const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
export const checked = (element: HTMLElement) => element.getAttribute('aria-checked')

// Opens the views button, compact or with the view's name.
export function openViews() {
  fireEvent.keyDown(screen.getByRole('button', { name: /^Vistas?(:|$)/ }), { key: 'Enter' })

  return screen.findByRole('menu')
}

export async function chooseView(label: string) {
  const menu = await openViews()
  fireEvent.click(within(menu).getByRole('menuitemradio', { name: new RegExp(label) }))
}

export const openFilters = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }))

  return screen.getByRole('dialog', { name: 'Filtros' })
}
