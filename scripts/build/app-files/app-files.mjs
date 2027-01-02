import { readFileSync } from 'node:fs'

const PUBLIC = new URL('../../../apps/web/public/', import.meta.url)
// The icon, and the script that sets the theme before the first paint.
export const APP_FILES = [
  'theme.js',
  'favicon.svg',
  'favicon-16.png',
  'favicon-32.png',
  'apple-touch-icon.png',
]

// The static files the backoffice shares with the app, from the app's own folder: one copy of each.
// apps/bo names @workampo/web in its package.json for them: that is how turbo knows to publish it when they change.
export function appFiles() {
  return {
    name: 'app-files',
    generateBundle() {
      for (const fileName of APP_FILES)
        this.emitFile({ type: 'asset', fileName, source: readFileSync(new URL(fileName, PUBLIC)) })
    },
  }
}
