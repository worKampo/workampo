import type { Language } from '@workampo/i18n'
import ca from './locales/ca/limits.json' with { type: 'json' }
import en from './locales/en/limits.json' with { type: 'json' }
import es from './locales/es/limits.json' with { type: 'json' }

// The names of the limits, apart from the texts of the screens: the API searches by them too, in any language.
export const limitTexts = { en, es, ca } satisfies Record<Language, typeof en>
