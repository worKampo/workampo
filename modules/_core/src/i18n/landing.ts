import { APP_NAME, type Language } from '@workampo/i18n'
import ca from './locales/ca/landing.json' with { type: 'json' }
import en from './locales/en/landing.json' with { type: 'json' }
import es from './locales/es/landing.json' with { type: 'json' }

export type LandingTexts = typeof en

// worKampo's landing is static HTML with no i18next (apps/marketing): its texts come whole, one set per
// language, with the product's name already in them.
export const landingTexts: Record<Language, LandingTexts> = {
  en: withAppName(en),
  es: withAppName(es),
  ca: withAppName(ca),
}

function withAppName(texts: LandingTexts): LandingTexts {
  return JSON.parse(JSON.stringify(texts).replaceAll('{{appName}}', APP_NAME))
}
