import type { ReloadStorage } from '../new-version/reload-on-navigation/reload-on-navigation'

const MARK = 'workampo:another-account'

// With a new version, leaving for /home is a full load, and a notice in memory would go with the page. The tab keeps
// that it is due, never the email. A blocked storage needs no mark: without one there is no such load either.
export const keepNotice = (storage: ReloadStorage) => write(storage, '1')

export const forgetNotice = (storage: ReloadStorage) => write(storage, '')

// Once.
export function takeNotice(storage: ReloadStorage) {
  try {
    if (!storage.getItem(MARK)) return false
  } catch {
    return false
  }
  forgetNotice(storage)

  return true
}

function write(storage: ReloadStorage, value: string) {
  try {
    storage.setItem(MARK, value)
  } catch {
    // Forgotten.
  }
}
