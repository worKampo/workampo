import { clearShellMemory } from '@workampo/ui/layout'
import { useSignOut } from '#app/use-cases/access/session/sign-out/sign-out.hook'

// Sign-out of every screen with an account menu: a successful one also forgets what the menu remembers, even
// if the screen is gone by then; a failed one keeps it.
export const useAccountSignOut = () => useSignOut({ onSignedOut: clearShellMemory })
