import '@workampo/ui/styles.css'
import { startBackoffice } from '@workampo/core/app/bo'

// As in apps/web/src/main.tsx: zod's first parse would break the CSP, and only forms need it.
void import('zod/v4/core').then(({ config }) => config({ jitless: true }))

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')

await startBackoffice({
  root,
  version: import.meta.env.VITE_APP_VERSION ?? 'dev',
  buildDate: import.meta.env.VITE_APP_BUILD_DATE,
  newsPublished: import.meta.env.VITE_NEWS_PUBLISHED === true,
  legalPublished: import.meta.env.VITE_LEGAL_PUBLISHED ?? [],
})
