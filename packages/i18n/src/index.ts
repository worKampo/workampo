export const LANGUAGES = ['en', 'es', 'ca'] as const
export type Language = (typeof LANGUAGES)[number]

// Endonyms: each name in its own language, never translated.
export const LANGUAGE_NAMES = { en: 'English', es: 'Español', ca: 'Català' } satisfies Record<
  Language,
  string
>

// The product name the user sees, in one place so it can change; internal names (repo, packages,
// Workers, providers) stay as they are. i18next passes it to every text as {{appName}}.
export const APP_NAME = 'worKampo'
