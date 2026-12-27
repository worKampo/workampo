import type { ReloadStorage } from './new-version/reload-on-navigation/reload-on-navigation'

const MARK = 'workampo:invite-way-back'
const INVITATIONS = '/invite/'

// The link of an invitation is a way into a company: as a way back after signing in, it never goes in an address.
export const isInvitationPath = (path: string) => path.startsWith(INVITATIONS)

// Google's sign-in leaves the app, and its start reads the way back from the address. It gets this one, which says
// nothing, and the page there takes the link this tab kept.
export const KEPT_INVITATION_PATH = INVITATIONS

// A blocked storage forgets it: the person opens the link again, now with their session.
export function keepInvitation(storage: ReloadStorage, path: string) {
  try {
    storage.setItem(MARK, path)
  } catch {
    // Forgotten.
  }
}

// Once, and only the path of an invitation.
export function takeInvitation(storage: ReloadStorage) {
  try {
    const path = storage.getItem(MARK)
    if (!path || !isInvitationPath(path)) return undefined
    storage.setItem(MARK, '')

    return path
  } catch {
    return undefined
  }
}
