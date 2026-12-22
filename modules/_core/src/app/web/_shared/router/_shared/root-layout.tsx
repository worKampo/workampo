import { Outlet } from '@tanstack/react-router'
import { RouteTitleTools } from '../../help/_shared/route-title-tools'
import { NewVersionPrompts } from '../../new-version/new-version-prompts/new-version-prompts'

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
