import { APP_NAME } from '@workampo/i18n'

// The static pages have no i18next to fill the product's name in.
export function withAppName<Texts>(texts: Texts): Texts {
  return JSON.parse(JSON.stringify(texts).replaceAll('{{appName}}', APP_NAME))
}
