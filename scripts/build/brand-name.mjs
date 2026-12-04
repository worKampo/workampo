import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Static files cannot import APP_NAME: the build writes it into index.html (%APP_NAME%) and into
// the manifest, made from manifest.template.json (ticket 238).
export function brandName(name) {
  let root = ''
  const manifest = () =>
    JSON.stringify({
      name,
      short_name: name,
      ...JSON.parse(readFileSync(join(root, 'manifest.template.json'), 'utf8')),
    })

  return {
    name: 'brand-name',
    configResolved(config) {
      root = config.root
    },
    // Before Vite's own %ENV% replacement, which warns about names it does not know.
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%APP_NAME%', name) },
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_request, response) => {
        response.setHeader('Content-Type', 'application/manifest+json')
        response.end(manifest())
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() })
    },
  }
}
