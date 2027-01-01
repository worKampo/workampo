import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { APP_NAME } from '@workampo/i18n'
import { defineConfig } from 'vitest/config'
import { appFiles } from '../../scripts/build/app-files/app-files.mjs'
import { brandName } from '../../scripts/build/brand-name/brand-name.mjs'
import { hasNews } from '../../scripts/build/changelog/changelog.mjs'
import { publishedLegal } from '../../scripts/build/legal/legal.mjs'
import { buildVersion } from '../../scripts/build/spa-version/spa-version.mjs'
import { limitLocalTestWorkers } from '../../scripts/lib/local-test-workers/local-test-workers.mjs'

limitLocalTestWorkers()

// As apps/web/vite.config.ts. The Worker's bundle goes beside it, in dist/worker.
export default defineConfig(({ command }) => ({
  define: {
    ...(command === 'build' && defineVersion()),
    'import.meta.env.VITE_NEWS_PUBLISHED': JSON.stringify(hasNews(process.env)),
    'import.meta.env.VITE_LEGAL_PUBLISHED': JSON.stringify(publishedLegal(process.env)),
  },
  plugins: [react(), tailwindcss(), brandName(APP_NAME, { hasManifest: false }), appFiles()],
  build: { outDir: 'dist/web' },
  test: { environment: 'node' },
}))

function defineVersion() {
  const { version, buildDate } = buildVersion({ env: process.env, dir: 'apps/bo' })
  return {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
    'import.meta.env.VITE_APP_BUILD_DATE': JSON.stringify(buildDate),
  }
}
