import { AppShell } from '../../app-shell'
import { CompanySwitcher } from '../../company-switcher/company-switcher'
import { HomeLink } from '../../items/_shared/home-link'
import { NavItem } from '../../items/_shared/nav-item'
import { NavSection } from '../../sections/_shared/nav-section/nav-section'
import { About } from './about.test-support'
import {
  COMPANY_PAGES,
  COMPANY_TOOLTIP,
  LABELS,
  type Options,
  SWITCHER_LABELS,
} from './fixtures.test-support'

// Links stay on the page: jsdom does not navigate.
const stay = (event: { preventDefault: () => void }) => event.preventDefault()

// Two companies, so the one at the top is a switcher.
const COMPANIES = ['Northwind Logistics', 'Sol Bakery'].map((name) => ({
  key: name,
  name,
  avatar: null,
  href: '/c/other',
}))

type ViewProps = {
  options: Options
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  open: Record<string, boolean>
  onOpenChange: (id: string, open: boolean) => void
}

// The shell as the app builds it: the company alone with its tooltip, Inicio and ⓘ in the top row.
export function View({ options, collapsed, onCollapsedChange, open, onOpenChange }: ViewProps) {
  const { name = 'Northwind Logistics', user = <button type="button">Ana</button> } = options
  const icon = <svg aria-hidden="true" />
  const pages = options.section?.pages ?? COMPANY_PAGES
  const current = options.section?.current

  return (
    <AppShell
      labels={LABELS}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      company={
        <CompanySwitcher
          labels={SWITCHER_LABELS}
          rows={COMPANIES}
          avatar={<span aria-hidden="true">NL</span>}
          name={name}
          tooltip={name === 'Northwind Logistics' ? COMPANY_TOOLTIP : `${name} · Propietario`}
        />
      }
      home={
        <HomeLink
          href="/c/northwind"
          onClick={stay}
          icon={icon}
          label="Inicio"
          current={!options.away && !current}
        />
      }
      tools={<About />}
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
      recent={options.recent}
      topbar={options.topbar}
      notifications={options.notifications}
      search={options.search}
    >
      <p>Contenido</p>
    </AppShell>
  )
}
