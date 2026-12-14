import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../../overlays/overlays'
import { ABOUT } from './fixtures.test-support'

// «Sobre worKampo»: the app brings the real ⓘ; here an icon button with a menu stands in for it.
export function About() {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button type="button" aria-label={ABOUT}>
          <svg aria-hidden="true" />
        </button>
      </MenuTrigger>
      <MenuContent aria-label={ABOUT}>
        <MenuItem>Novedades</MenuItem>
      </MenuContent>
    </Menu>
  )
}
