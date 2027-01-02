import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Static files cannot import APP_NAME: the build writes it into index.html (%APP_NAME%) and into
// the manifest, made from manifest.template.json (ticket 238). %APP_NAME_LIGHT% and %APP_NAME_BOLD% are its two
// halves as the logo writes them (packages/ui, Wordmark). The backoffice is not installed, so it has no manifest.
export function brandName(name, { hasManifest = true } = {}) {
  let root = ''
  const manifest = () =>
    JSON.stringify({
      ...JSON.parse(readFileSync(join(root, 'manifest.template.json'), 'utf8')),
      name,
      short_name: name,
    })
  const write = (html) =>
    html
      .replaceAll('%APP_NAME%', name)
      .replaceAll('%APP_NAME_LIGHT%', name.slice(0, 3))
      .replaceAll('%APP_NAME_BOLD%', name.slice(3))

  return {
    name: 'brand-name',
    configResolved(config) {
      root = config.root
    },
    // Before Vite's own %ENV% replacement, which warns about names it does not know.
    transformIndexHtml: { order: 'pre', handler: write },
    ...(hasManifest && {
      configureServer(server) {
        server.middlewares.use('/manifest.webmanifest', (_request, response) => {
          response.setHeader('Content-Type', 'application/manifest+json')
          response.end(manifest())
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() })
      },
    }),
  }
}
