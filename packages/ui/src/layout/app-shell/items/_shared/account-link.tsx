import { type ComponentProps, useContext } from 'react'
import { MenuIcon, MenuItem } from '../../../../overlays/overlays'
import { PlaceContext } from '../../app-shell.place-context'

// «Mi cuenta» in the user menu: a link to a page of the app, so it also closes the side menu that holds the menu.
// Routers wrap it (TanStack Router: createLink(AccountLink)).
export function AccountLink({ href, children, onClick, ...props }: ComponentProps<'a'>) {
  const { onNavigate } = useContext(PlaceContext)

  return (
    <MenuItem asChild>
      <a
        href={href}
        onClick={(event) => {
          onClick?.(event)
          onNavigate?.()
        }}
        {...props}
      >
        <MenuIcon name="person" />
        {children}
      </a>
    </MenuItem>
  )
}
