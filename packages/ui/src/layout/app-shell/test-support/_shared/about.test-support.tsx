import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../../../overlays/overlays'
import { AboutButton } from '../../items/_shared/about-button'
import { ABOUT } from './fixtures.test-support'

// «Sobre worKampo»: the app brings the real ⓘ; here an icon button with a menu stands in for it.
export function About() {
  return (
    <Menu>
      <MenuTrigger asChild>
        <AboutButton label={ABOUT} />
      </MenuTrigger>
      <MenuContent aria-label={ABOUT}>
        <MenuItem>Novedades</MenuItem>
      </MenuContent>
    </Menu>
  )
}
