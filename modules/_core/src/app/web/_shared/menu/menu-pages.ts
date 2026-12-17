import type { ReactNode } from 'react'

// A page of the menu the person can open now, as «Recientes» needs it. A section lists its pages (the company's:
// `useCompanyPages`); the rule of who can open one is the section's own, so a page the person cannot open is not
// here, and what was kept for it is not shown.
export type MenuPage = {
  /** Stable, never the text: what the browser keeps, so the name follows the language. */
  id: string
  /** The company's path (`/c/$slug/...`). */
  to: string
  /** The name the menu gives it. */
  label: string
  /** Its name in «Recientes» when the menu's needs its section to tell it apart («Ajustes de Empresa»). */
  recentLabel?: string
  /** Its own icon, else the one of its section. */
  icon: ReactNode
}

/** The page the path is on: a record or a drawer opened inside a page counts as that page. The longest wins. */
export function pageAt(
  pages: readonly MenuPage[],
  where: { pathname: string; hrefOf: (to: string) => string },
) {
  let found: { page: MenuPage; length: number } | undefined
  for (const page of pages) {
    const href = where.hrefOf(page.to)
    const inside = where.pathname === href || where.pathname.startsWith(`${href}/`)
    if (inside && href.length > (found?.length ?? -1)) found = { page, length: href.length }
  }
  return found?.page
}
