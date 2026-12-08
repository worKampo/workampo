import { useState } from 'react'
import { AppShell } from '../app-shell'
import { CompanyLink } from '../items/company-link'
import { NavItem } from '../items/nav-item'
import { LABELS, type Options } from './fixtures.test-support'

// Links stay on the page: jsdom does not navigate.
const stay = (event: { preventDefault: () => void }) => event.preventDefault()

// Owns `collapsed` like the page does, so pinning and folding change what the shell shows.
export function Shell({
  collapsed: initial = false,
  onCollapsedChange = () => {},
  name = 'Northwind Logistics',
  user = <button type="button">Ana</button>,
  topbar,
  search,
  notifications,
}: Options) {
  const [collapsed, setCollapsed] = useState(initial)
  const icon = <svg aria-hidden="true" />

  return (
    <AppShell
      labels={LABELS}
      collapsed={collapsed}
      onCollapsedChange={(next) => {
        onCollapsedChange(next)
        setCollapsed(next)
      }}
      company={
        <CompanyLink
          href="/companies"
          onClick={stay}
          avatar={<span aria-hidden="true">NL</span>}
          name={name}
          meta="Propietario"
        />
      }
      nav={
        <>
          <NavItem href="/c/northwind" onClick={stay} icon={icon} label="Inicio" current />
          <NavItem href="/c/northwind/x" onClick={stay} icon={icon} label="Otra" />
        </>
      }
      user={user}
      topbar={topbar}
      search={search}
      notifications={notifications}
    >
      <p>Contenido</p>
    </AppShell>
  )
}
