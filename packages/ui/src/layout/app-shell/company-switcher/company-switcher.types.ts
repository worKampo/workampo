import type { MouseEvent, ReactNode } from 'react'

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
}

export type CompanySwitcherProps = {
  avatar: ReactNode
  name: string
  /** «Northwind Logistics · Propietario». */
  tooltip?: ReactNode
  labels: CompanySwitcherLabels
  /** Undefined while the list has not arrived; with less than two the name opens nothing. */
  rows?: CompanySwitcherRow[] | undefined
}

/** The switcher once there is another company to change to. */
export type WithRows = CompanySwitcherProps & { rows: CompanySwitcherRow[] }
