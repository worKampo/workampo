// The last step of the web build: worKampo's web (apps/marketing) beside the SPA, in the one folder
// the app's Worker serves (ADR-0012). `/` is the landing's, so the SPA's shell takes another name:
//   spa.html  what apps/web/public/_redirects serves at every address of the app
//   404.html  the same shell, which shows «Página no encontrada» at an address nobody has
//   node scripts/build/web-dist/web-dist.mjs <web dist dir> <marketing dist dir>
import { constants, copyFileSync, mkdirSync, readdirSync, renameSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'

export function assembleWebDist(webDist, marketingDist) {
  renameSync(join(webDist, 'index.html'), join(webDist, 'spa.html'))
  copyFileSync(join(webDist, 'spa.html'), join(webDist, '404.html'))
  const files = readdirSync(marketingDist, { recursive: true, withFileTypes: true })
  for (const file of files.filter((entry) => entry.isFile())) {
    const from = join(file.parentPath, file.name)
    const to = join(webDist, relative(marketingDist, from))
    mkdirSync(dirname(to), { recursive: true })
    // Fails on a file of the same name in both: one would hide the other.
    copyFileSync(from, to, constants.COPYFILE_EXCL)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [webDist, marketingDist] = process.argv.slice(2)
  if (!webDist || !marketingDist)
    throw new Error('usage: web-dist.mjs <web dist dir> <marketing dist dir>')
  assembleWebDist(webDist, marketingDist)
}
