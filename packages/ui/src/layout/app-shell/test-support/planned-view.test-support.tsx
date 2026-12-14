import { AppShell } from '../app-shell'
import { CompanyLink } from '../items/company-link'
import { NavItem } from '../items/nav-item'
import { About } from './about.test-support'
import { COMPANY_PAGES, COMPANY_TOOLTIP, LABELS, type Options } from './fixtures.test-support'
import type { Parts } from './planned.test-support'

// Links stay on the page: jsdom does not navigate.
const stay = (event: { preventDefault: () => void }) => event.preventDefault()

export type View = {
  options: Options
  parts: Parts
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  open: Record<string, boolean>
  onOpenChange: (id: string, open: boolean) => void
}

// The shell of #446. The props it adds go in as an object, so this compiles before the shell has them.
export function PlannedView({
  options,
  parts,
  collapsed,
  onCollapsedChange,
  open,
  onOpenChange,
}: View) {
  const { HomeLink, NavSection } = parts
  const { name = 'Northwind Logistics', user = <button type="button">Ana</button> } = options
  const icon = <svg aria-hidden="true" />
  const pages = options.section?.pages ?? COMPANY_PAGES
  const current = options.section?.current
  const home = (
    <HomeLink
      href="/c/northwind"
      onClick={stay}
      icon={icon}
      label="Inicio"
      current={!options.away && !current}
    />
  )
  const added = { home, tools: <About /> }

  return (
    <AppShell
      labels={LABELS}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      company={
        <CompanyLink
          href="/companies"
          onClick={stay}
          avatar={<span aria-hidden="true">NL</span>}
          name={name}
          {...{
            tooltip: name === 'Northwind Logistics' ? COMPANY_TOOLTIP : `${name} · Propietario`,
          }}
        />
      }
      nav={
        <>
          {options.section && (
            <NavSection
              id="company"
              icon={icon}
              label="Empresa"
              open={open.company}
              onOpenChange={(next) => onOpenChange('company', next)}
              options={pages.map((label) => ({
                href: `/c/northwind/${label.toLowerCase()}`,
                label,
                current: label === current,
                onClick: stay,
              }))}
            />
          )}
          <NavItem href="/c/northwind/x" onClick={stay} icon={icon} label="Otra" />
        </>
      }
      user={user}
      topbar={options.topbar}
      notifications={options.notifications}
      search={options.search}
      {...added}
    >
      <p>Contenido</p>
    </AppShell>
  )
}
