/** The legal texts of the web, in the order they are listed: each one's address (`/legal/<key>`) and its folder. */
export const LEGAL_TEXTS = [
  'privacy',
  'terms',
  'cookies',
  'notice',
  'dpa',
  'subprocessors',
] as const

export type LegalText = (typeof LEGAL_TEXTS)[number]
