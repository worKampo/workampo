// Which repo file or folder a path written in a file names, on one side of the move: a relative
// path, a package's `#` import, a workspace package's export or a path from the repo root.
import { posix } from 'node:path'

const SUFFIXES = ['', '.ts', '.tsx', '.mjs', '.js', '.json', '.d.ts', '/index.ts', '/index.tsx']
const PACKAGE_JSON = /^(?:apps|packages|modules)\/[^/]+\/package\.json$/

// One side of the move: its files, its folders and how to read a file of it.
export function makeTree(files, read) {
  const dirs = new Set()
  for (const file of files)
    for (let dir = posix.dirname(file); dir !== '.'; dir = posix.dirname(dir)) dirs.add(dir)
  const packages = files
    .filter((file) => PACKAGE_JSON.test(file))
    .map((file) => ({ dir: posix.dirname(file), json: parseJson(read(file)) }))

  return { files: new Set(files), dirs, packages }
}

function parseJson(text) {
  try {
    return JSON.parse(text ?? '')
  } catch {
    return {}
  }
}

// A map target: a string, or the first string of a conditions object.
const targetOf = (value) =>
  typeof value === 'string' ? value : Object.values(value ?? {}).find((v) => typeof v === 'string')

function fromMap(map, key) {
  for (const [pattern, value] of Object.entries(map ?? {})) {
    const target = targetOf(value)
    if (!target) continue
    if (pattern === key) return target
    const [head, tail] = pattern.split('*')
    if (tail !== undefined && key.startsWith(head) && key.endsWith(tail))
      return target.replaceAll('*', key.slice(head.length, key.length - tail.length))
  }

  return null
}

function packagePath(tree, { from, spec }) {
  if (spec.startsWith('#')) {
    const owner = tree.packages
      .filter((pkg) => from.startsWith(`${pkg.dir}/`))
      .sort((a, b) => b.dir.length - a.dir.length)[0]
    const target = owner && fromMap(owner.json.imports, spec)

    return target ? posix.join(owner.dir, target) : null
  }
  const pkg = tree.packages.find(
    (candidate) => spec === candidate.json.name || spec.startsWith(`${candidate.json.name}/`),
  )
  if (!pkg) return null
  const target = fromMap(pkg.json.exports, `.${spec.slice(pkg.json.name.length)}`)

  return target ? posix.join(pkg.dir, target) : null
}

// How a path is written, which a move may not change: its prefix (`./` or `../`, `/`, `#`, a package,
// none), a trailing slash, and the suffix the reader adds (`.ts`, `/index.ts`) or none.
function shapeOf(written, suffix) {
  const prefix = /^(?:\.{1,2}\/|\/|#|@)/.exec(written)?.[0].replace(/^\.\.?\//, '.') ?? ''

  return `${prefix}|${written.endsWith('/') ? '/' : ''}|${suffix}`
}

// { kind: 'file' | 'dir', path, shape } or null; `written` is the path as the file writes it, when a
// reader adds a prefix to it (a markdown link).
export function resolve(tree, { from, spec, written = spec }) {
  let base
  if (spec.startsWith('#') || spec.startsWith('@')) base = packagePath(tree, { from, spec })
  else if (spec.startsWith('./') || spec.startsWith('../'))
    base = posix.join(posix.dirname(from), spec)
  else base = posix.normalize(spec.replace(/^\/+/, ''))
  if (!base || base.startsWith('..')) return null
  const bare = base.replace(/\/$/, '')
  // "../../" from a script names the repo's root, as in new URL('../../', import.meta.url).
  if (bare === '.')
    return spec.startsWith('.') ? { kind: 'dir', path: '.', shape: shapeOf(written, '') } : null
  // A path that ends in "/" names a folder, never a file beside it.
  if (spec.endsWith('/'))
    return tree.dirs.has(bare) ? { kind: 'dir', path: bare, shape: shapeOf(written, '') } : null
  const suffixes = [...SUFFIXES, 'js->ts']
  const candidates = [...SUFFIXES.map((suffix) => bare + suffix), bare.replace(/\.js$/, '.ts')]
  const at = candidates.findIndex((candidate) => tree.files.has(candidate))
  if (at >= 0) return { kind: 'file', path: candidates[at], shape: shapeOf(written, suffixes[at]) }

  return tree.dirs.has(bare) ? { kind: 'dir', path: bare, shape: shapeOf(written, '') } : null
}
