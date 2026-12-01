export const LANGUAGES = ['en', 'es', 'ca'] as const
export type Language = (typeof LANGUAGES)[number]

// Endonyms: each name in its own language, never translated.
export const LANGUAGE_NAMES = { en: 'English', es: 'Español', ca: 'Català' } satisfies Record<
  Language,
  string
>
