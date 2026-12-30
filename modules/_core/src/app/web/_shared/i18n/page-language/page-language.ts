import type { Language } from '@workampo/i18n'
import { isLanguage } from '@workampo/i18n/resolve-language'
import type { ReloadStorage } from '../../new-version/reload-on-navigation/reload-on-navigation'

const KEY = 'workampo:page-language'

// The language of the public page that led to the sign-in (`/login?lang=es`). It is not a choice, so it never goes to
// the cookie or the account: only this tab keeps it, also across the way to Google and back (ADR-0047).
// A blocked storage forgets it, and the browser's language is used.
export function keepPageLanguage(storage: ReloadStorage, language: Language) {
  write(storage, language)
}

export function readPageLanguage(storage: ReloadStorage): Language | undefined {
  try {
    const value = storage.getItem(KEY) ?? ''

    return isLanguage(value) ? value : undefined
  } catch {
    return undefined
  }
}

export function forgetPageLanguage(storage: ReloadStorage) {
  if (readPageLanguage(storage)) write(storage, '')
}

function write(storage: ReloadStorage, value: string) {
  try {
    storage.setItem(KEY, value)
  } catch {
    // Forgotten.
  }
}
