import type { Language } from '@workampo/i18n'
import { isLanguage } from '@workampo/i18n/resolve-language'

// __Host-: only this origin over https may set or read it, and no Domain can widen it.
const NAME = '__Host-lang'
const ATTRIBUTES = 'Secure; Path=/; SameSite=Lax'
const ONE_YEAR_IN_SECONDS = 31_536_000

// Any value outside the language list counts as no cookie at all.
export function readLanguageCookie(cookies = pageCookies()): Language | undefined {
  for (const cookie of cookies.split(';')) {
    const separator = cookie.indexOf('=')
    if (separator < 0 || cookie.slice(0, separator).trim() !== NAME) continue
    const value = cookie.slice(separator + 1).trim()

    return isLanguage(value) ? value : undefined
  }

  return undefined
}

export function writeLanguageCookie(language: Language) {
  setCookie(`${NAME}=${language}; ${ATTRIBUTES}; Max-Age=${ONE_YEAR_IN_SECONDS}`)
}

export function deleteLanguageCookie() {
  setCookie(`${NAME}=; ${ATTRIBUTES}; Max-Age=0`)
}

// A browser that blocks cookies throws even on reading them.
function pageCookies() {
  try {
    return document.cookie
  } catch {
    return ''
  }
}

function setCookie(text: string) {
  try {
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in every supported browser.
    document.cookie = text
  } catch {
    // Blocked cookies: the choice lasts only this visit.
  }
}
