import { APP_NAME, LANGUAGES, type Language } from '@workampo/i18n'
import { FALLBACKS, fallbackLanguages, resolveLanguage } from '@workampo/i18n/resolve-language'
import i18next, { type BackendModule, type CustomTypeOptions } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { loadNamespace } from '#i18n/load-namespace'
import { readLanguageCookie } from './language-cookie/language-cookie'

// Catalan falls back to Spanish before English, the same chain the API uses (ADR-0047).
export const fallbackLng = {
  ...Object.fromEntries(Object.entries(FALLBACKS).filter(([, chain]) => chain.length > 0)),
  default: ['en'],
}

// Only the active language's chain and the namespaces in use are fetched (ADR-0073 point 4).
const onDemand: BackendModule = {
  type: 'backend',
  init() {},
  // biome-ignore lint/complexity/useMaxParams: the signature is i18next's backend contract.
  read(language, namespace, callback) {
    loadNamespace({ language, namespace }).then(
      (texts) => callback(null, texts),
      (error: Error) => callback(error, false),
    )
  },
}

// Every change, the start included, reaches <html lang>.
i18next.on('languageChanged', (language) => {
  document.documentElement.lang = language
})

let browser: Language = 'en'

// Kept from the start: the guards fall back to it once no account or cookie picks a language.
export const browserLanguage = () => browser

// No detector plugin: our own order of ADR-0047 picks the language.
export async function initI18n(preferences: readonly string[]) {
  browser = resolveLanguage(preferences)
  const lng = readLanguageCookie() ?? browser

  await i18next
    .use(onDemand)
    .use(initReactI18next)
    .init({
      lng,
      fallbackLng,
      supportedLngs: [...LANGUAGES],
      ns: ['common'],
      defaultNS: 'access',
      interpolation: { escapeValue: false, defaultVariables: { appName: APP_NAME } },
    })

  return i18next
}

// Every text a page uses, its own and the shared ones, asked for by its loader beside its code and its data: a page
// that asks as it draws waits again for each file. It never fails: without them the page opens all the same.
export async function loadTexts(...namespaces: (keyof CustomTypeOptions['resources'])[]) {
  await i18next.loadNamespaces(namespaces)
}

// i18next switches even when a load fails, which would mix languages: every text the page uses
// loads first, and a failure throws before anything changes.
export async function switchLanguage(language: Language) {
  await loadLanguage(language)
  await i18next.changeLanguage(language)
}

// Loads without switching, for a switch that waits on something else too.
export async function loadLanguage(language: Language) {
  const namespaces = [i18next.options.ns ?? []].flat()
  await Promise.all(
    [language, ...fallbackLanguages(language)].flatMap((lng) =>
      namespaces
        .filter((namespace) => !i18next.hasResourceBundle(lng, namespace))
        .map(async (namespace) => {
          i18next.addResourceBundle(
            lng,
            namespace,
            await loadNamespace({ language: lng, namespace }),
          )
        }),
    ),
  )
}
