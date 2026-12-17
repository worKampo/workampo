import { Outlet } from '@tanstack/react-router'
import { RouteTitleTools } from '../help/route-title-tools'
import { NewVersionPrompts } from '../new-version/new-version-prompts'

export function RootLayout() {
  return (
    <>
      <RouteTitleTools>
        <Outlet />
      </RouteTitleTools>
      <NewVersionPrompts />
    </>
  )
}
