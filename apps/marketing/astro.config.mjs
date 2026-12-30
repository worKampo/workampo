import starlight from '@astrojs/starlight'
import tailwindcss from '@tailwindcss/vite'
import { APP_NAME } from '@workampo/i18n'
import { defineConfig } from 'astro/config'
import { showsDrafts } from '../../scripts/build/drafts/drafts.mjs'

// Astro sends no usage data, on any machine nor in CI.
process.env.ASTRO_TELEMETRY_DISABLED = '1'

// The public web, static files of the app's Worker (ADR-0012): apps/web's build puts them beside the SPA.
export default defineConfig({
  // The production address of project.yaml: hreflang, canonical and the sitemap need it whole.
  site: 'https://app.workampo.workers.dev',
  trailingSlash: 'always',
  // Starlight would load every linked page ahead, the landing's too.
  prefetch: false,
  integrations: [
    // Our sitemap has every page (src/pages/sitemap.xml.ts): this name keeps Starlight from adding its own.
    { name: '@astrojs/sitemap', hooks: {} },
    // The help at /docs (ADR-0025), in our own frame: with the CSP, none of its inline scripts may stay.
    starlight({
      title: APP_NAME,
      locales: {
        es: { label: 'Español', lang: 'es' },
        en: { label: 'English', lang: 'en' },
        ca: { label: 'Català', lang: 'ca' },
      },
      defaultLocale: 'en',
      disable404Route: true,
      // The search of the help's home: only what a guide marks with data-pagefind-body, one index per language.
      pagefind: true,
      expressiveCode: false,
      components: {
        Head: './src/site/site.head.astro',
        ThemeProvider: './src/site/site.theme.astro',
        PageFrame: './src/site/site.frame.astro',
        PageTitle: './src/site/site.title.astro',
        Header: './src/site/site.bare.astro',
        TwoColumnContent: './src/site/site.bare.astro',
        ContentPanel: './src/site/site.bare.astro',
        MarkdownContent: './src/site/site.bare.astro',
        Footer: './src/site/site.bare.astro',
      },
    }),
  ],
  // Every file the pages use, with its hash in the name; apps/web/public/_headers caches the folder for good.
  build: { assets: 'landing', inlineStylesheets: 'never' },
  // The CSP allows no inline script and no data: script, so nothing is inlined.
  // Tailwind only reads the app's tokens for the help (packages/ui).
  // Vite's own CSS minifier joins `animation` and `animation-timeline` in one rule browsers refuse, and
  // the landing stays still: esbuild leaves them apart.
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0, cssMinify: 'esbuild' },
    // Every build but production's shows the drafts of the changelog (ADR-0086) and of the legal texts.
    define: { __SHOWS_DRAFTS__: JSON.stringify(showsDrafts(process.env)) },
  },
})
