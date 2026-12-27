import type { ReloadStorage } from '../../../../_shared/new-version/reload-on-navigation/reload-on-navigation'

const MARK = 'workampo:invite-accepted'

// That the person pressed «Aceptar y continuar» for this link, in this tab, before going for the code: only then is it
// accepted when they come back. A blocked storage forgets it, and they press again.
export function keepPress(storage: ReloadStorage, token: string) {
  try {
    storage.setItem(MARK, token)
  } catch {
    // Forgotten.
  }
}

// Once: a second visit to the link accepts nothing by itself.
export function takePress(storage: ReloadStorage, token: string) {
  try {
    if (storage.getItem(MARK) !== token) return false
    storage.setItem(MARK, '')

    return true
  } catch {
    return false
  }
}
