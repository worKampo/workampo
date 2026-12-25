import type { Language } from '@workampo/i18n'
import ca from './locales/ca/landing.json' with { type: 'json' }
import en from './locales/en/landing.json' with { type: 'json' }
import es from './locales/es/landing.json' with { type: 'json' }
import { withAppName } from './with-app-name'

export type LandingTexts = typeof en

// worKampo's landing is static HTML with no i18next (apps/marketing): its texts come whole, one set per
// language, with the product's name already in them.
export const landingTexts: Record<Language, LandingTexts> = {
  en: withAppName(en),
  es: withAppName(es),
  ca: withAppName(ca),
}
