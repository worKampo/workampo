import type { Language } from '@workampo/i18n'
import ca from './locales/ca/help.json' with { type: 'json' }
import en from './locales/en/help.json' with { type: 'json' }
import es from './locales/es/help.json' with { type: 'json' }
import { withAppName } from './with-app-name'

export type HelpTexts = typeof en

// The help's own pages are static HTML (apps/marketing), as the landing.
export const helpTexts: Record<Language, HelpTexts> = {
  en: withAppName(en),
  es: withAppName(es),
  ca: withAppName(ca),
}
