// Layout of code folders (docs/process/code-conventions.md, "Layout").
import { posix } from 'node:path'

// Files at the root of src/ that gather every domain, since _shared/ may not import domains.
const GATHERERS = [
  'route-tree.ts',
  'menu.tsx',
  'index.ts',
  'contract.ts',
  'errors.ts',
  'env.ts',
  'main.tsx',
]
// Packages whose src/ has its own written exception: families plus styles/, a one-purpose package, the
// server platform, whose folders are technical capabilities (ADR-0098 point 3), and the public web,
// whose folders are its pages and Astro's pages/.
const OWN_LAYOUT = [
  'packages/ui',
  'packages/i18n',
  'packages/protocol',
  'packages/server',
  'apps/marketing',
]

export const isCode = (path) =>
  /\.(ts|tsx|mjs)$/.test(path) &&
  !/\.(test|int\.test|e2e|contract)\.tsx?$|\.test\.mjs$|\.d\.ts$/.test(path)

const isTest = (path) => /\.(test|int\.test)\.(ts|tsx|mjs)$/.test(path)

// Inside src/, or a module's layer, only _shared/, one folder per domain and the files that gather
// every domain.
export function srcLayoutErrors({ files, domains }) {
  return files
    .map((path) =>
      path.match(
        /^((?:apps|packages)\/[^/]+\/src|modules\/[^/]+\/src\/(?:server\/use-cases|app\/use-cases|domain|app\/web))\/([^/]+)(\/)?/,
      ),
    )
    .filter((m) => m && !OWN_LAYOUT.some((own) => m[1] === `${own}/src`))
    .filter(([path, , first, isFolder]) => {
      if (isFolder) return first !== '_shared' && !domains.includes(first)
      // A gatherer's test may be split by part (index.routes.int.test.ts), with one support file.
      const base = first
        .replace(/(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)?\.(?:test|int\.test)\.(ts|tsx)$/, '.$1')
        .replace(/\.test-support\.(ts|tsx)$/, '.$1')
        .replace(/\.tsx?$/, '')

      return (
        !GATHERERS.some((g) => g.replace(/\.tsx?$/, '') === base) || !(isCode(path) || isTest(path))
      )
    })
    .map(
      ([path, pkg, first]) =>
        `${path}: ${pkg}/ holds only _shared/, a domain folder or a file gathering every domain, not "${first}"`,
    )
}

const APP_CORE = 'modules/_core/src/app/use-cases/'
const API_SRC = 'modules/_core/src/server/use-cases/'

// A use-case hook calls one API route, so its folder mirrors the route's folder in server/use-cases.
export function hookMirrorErrors(files) {
  const hookDirs = new Set(
    files
      .filter((path) => path.startsWith(APP_CORE) && path.endsWith('.hook.ts'))
      // A hook in a use case's _shared/ belongs to that use case.
      .map((path) =>
        posix.dirname(path.slice(APP_CORE.length)).replace(/^(.+\/.+)\/_shared$/, '$1'),
      )
      .filter((dir) => dir.includes('/') && !dir.startsWith('_shared/')),
  )

  return (
    [...hookDirs]
      // A use case is a folder with its .route.ts; a feature's folder alone does not count.
      .filter(
        (dir) =>
          !files.some(
            (path) => posix.dirname(path) === `${API_SRC}${dir}` && path.endsWith('.route.ts'),
          ),
      )
      .map(
        (dir) =>
          `${APP_CORE}${dir}/: a use-case hook folder needs ${API_SRC}${dir}/; a page hook belongs in app/web`,
      )
  )
}

// A domain has one _repo/, and a folder too big is split by feature: a repo may also sit in
// one feature folder right under _repo/ (`<domain>/_repo/<feature>/`), never deeper.
const LAYER_FOLDERS = [
  [/\.repo\.ts$/, '_repo', { featureFolder: true }],
  [/\.api(\.test)?\.ts$/, '_api', { featureFolder: false }],
]

// The layer folder holds the file directly, or, where the layer allows it, through one feature folder.
const inLayerFolder = (path, [, folder, { featureFolder }]) => {
  const dir = posix.dirname(path)

  return (
    posix.basename(dir) === folder ||
    (featureFolder && posix.basename(posix.dirname(dir)) === folder)
  )
}

export function layerFolderErrors(files) {
  return files
    .filter((path) =>
      /^(?:(?:apps|packages)\/[^/]+\/src|modules\/[^/]+\/src\/(?:server\/use-cases|app\/use-cases|domain|app\/web))\/[^/]+\//.test(
        path,
      ),
    )
    .flatMap((path) => {
      const rule = LAYER_FOLDERS.find(([pattern]) => pattern.test(path))
      if (!rule || inLayerFolder(path, rule)) return []

      return [`${path}: inside a domain this file lives only in a ${rule[1]}/ folder`]
    })
}
