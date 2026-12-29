import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { APP_NAME } from '@workampo/i18n'
import { defineConfig } from 'vitest/config'
import { brandName } from '../../scripts/build/brand-name/brand-name.mjs'
import { hasNews } from '../../scripts/build/changelog/changelog.mjs'
import { publishedLegal } from '../../scripts/build/legal/legal.mjs'
import { buildVersion } from '../../scripts/build/spa-version/spa-version.mjs'
import { limitLocalTestWorkers } from '../../scripts/lib/local-test-workers/local-test-workers.mjs'

limitLocalTestWorkers()

// Every build carries a real version (R8); dev and vitest run as 'dev'.
export default defineConfig(({ command }) => ({
  define: {
    ...(command === 'build' && defineVersion()),
    // The app links to the changelog only when the web built with it has one.
    'import.meta.env.VITE_NEWS_PUBLISHED': JSON.stringify(hasNews(process.env)),
    // And to each legal text only when that web publishes it.
    'import.meta.env.VITE_LEGAL_PUBLISHED': JSON.stringify(publishedLegal(process.env)),
  },
  plugins: [react(), tailwindcss(), brandName(APP_NAME)],
  // The size budget reads which chunks each screen needs (scripts/build/web-size-budget/web-size-budget.mjs).
  // The router in one chunk: split across the lazy screens that share it, it gzips worse.
  build: {
    manifest: true,
    rolldownOptions: {
      output: { advancedChunks: { groups: [{ name: 'router', test: /[\\/]@tanstack[\\/]/ }] } },
    },
  },
  // Development only: the Worker serves the API on the same origin in every environment.
  // The app's port is 8787, or the one `pnpm dev` sets in WORKAMPO_API_PORT for another folder.
  // The landing, the help and the legal texts are not Vite's: their addresses go to the Worker too, which serves
  // the built ones.
  server: {
    proxy: Object.fromEntries(
      ['/api', '^/(es|en|ca)/', '^/landing/', '^/docs(/|\\?|$)', '^/legal/', '^/(\\?|$)'].map(
        (path) => [path, `http://localhost:${process.env.WORKAMPO_API_PORT ?? 8787}`],
      ),
    ),
  },
  // A test's own finds wait up to 5 s (asyncUtilTimeout); the test needs room above that for its
  // first visit, which loads lazy screens and translations, when the whole check runs at once.
  test: { environment: 'jsdom', testTimeout: 15_000 },
}))

function defineVersion() {
  const { version, buildDate } = buildVersion({ env: process.env })
  return {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
    'import.meta.env.VITE_APP_BUILD_DATE': JSON.stringify(buildDate),
  }
}
