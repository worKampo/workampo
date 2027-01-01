export const LANGUAGES = ['en', 'es', 'ca'] as const
export type Language = (typeof LANGUAGES)[number]

// Endonyms: each name in its own language, never translated.
export const LANGUAGE_NAMES = { en: 'English', es: 'Español', ca: 'Català' } satisfies Record<
  Language,
  string
>

// The language chosen before signing in: the app writes it, the Worker reads it for the help at /docs.
// __Host-: only this origin over https may set it, and no Domain can widen it.
export const LANGUAGE_COOKIE = '__Host-lang'

// In an address of the help: the language the app shows, which the Worker cannot know by itself when it is the company's.
export const LANGUAGE_PARAM = 'lang'

// The product name the user sees, in one place so it can change; internal names (repo, packages,
// Workers, providers) stay as they are. i18next passes it to every text as {{appName}}.
export const APP_NAME = 'worKampo'
