import { defineConfig } from 'astro/config'

// Astro sends no usage data, on any machine nor in CI.
process.env.ASTRO_TELEMETRY_DISABLED = '1'

// worKampo's web, static files of the app's Worker (ADR-0012): apps/web's build puts them beside the SPA.
export default defineConfig({
  // The production address of project.yaml: hreflang, canonical and the sitemap need it whole.
  site: 'https://app.workampo.workers.dev',
  trailingSlash: 'always',
  // Every file the pages use, with its hash in the name; apps/web/public/_headers caches the folder for good.
  build: { assets: 'landing', inlineStylesheets: 'never' },
  // The CSP allows no inline script and no data: script, so nothing is inlined.
  vite: { build: { assetsInlineLimit: 0 } },
})
