// What a package publishes (code conventions, "Names"): named entries only, and no barrels.

// The entry of each packages/ui family is the only file that re-exports.
const REEXPORTERS = [/^packages\/ui\/src\/([^/]+)\/\1\.ts$/]

export function exportPatternErrors({ path, text }) {
  if (!/^(apps|packages|modules)\/[^/]+\/package\.json$/.test(path)) return []
  const exports = JSON.parse(text).exports ?? {}
  const keys = typeof exports === 'string' ? ['.'] : Object.keys(exports)

  return keys
    .filter((key) => key.includes('*'))
    .map((key) => `${path}: exports "${key}" is a pattern; name each entry other packages use`)
}

// A module's public surface is one gate per layer (ADR-0097), never one entry per file; a new app layer
// (app/mobile) adds its gate here and in the GATES constant of .dependency-cruiser.cjs.
const MODULE_GATES = [
  'domain',
  'i18n',
  'server',
  'server/testing',
  'app/use-cases',
  'app/web',
  'app/bo',
]
const GATE_FILE = new RegExp(`^modules/[^/]+/src/(?:${MODULE_GATES.join('|')})\\.ts$`)

// Each export key is a layer gate, and its file is the key's path under src/, so a reader finds it.
export function moduleExportKeyErrors({ path, text }) {
  if (!/^modules\/[^/]+\/package\.json$/.test(path)) return []

  return Object.entries(JSON.parse(text).exports ?? {}).flatMap(([key, value]) => {
    if (!MODULE_GATES.includes(key.slice(2)))
      return [
        // Export keys, not paths: built from '.' so the mechanical move never rewrites them.
        `${path}: exports "${key}" is not a layer gate; use one of ${MODULE_GATES.map((gate) => ['.', gate].join('/')).join(', ')}`,
      ]
    if (value !== `./src/${key.slice(2)}.ts`)
      return [
        `${path}: exports "${key}" must point to its gate ./src/${key.slice(2)}.ts, not "${value}"`,
      ]

    return []
  })
}

// A gate only re-exports a list written by hand: no export *, nothing defined, nothing else.
export function moduleGateErrors({ path, text }) {
  if (!GATE_FILE.test(path)) return []

  const rest = text
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    .replace(/^export (?:type )?\{[^}]*\} from '[^']+';?$/gm, '')

  return rest.trim()
    ? [
        `${path}: a gate only re-exports names it lists (export { a, b } from '…'); it defines nothing`,
      ]
    : []
}

// Inside a module the layers use its # aliases; its package name is for the apps and other modules.
export function selfImportErrors({ files, read }) {
  return files
    .filter((path) => /^modules\/[^/]+\/package\.json$/.test(path))
    .flatMap((pkgPath) => {
      const dir = pkgPath.slice(0, -'package.json'.length)
      const name = JSON.parse(read(pkgPath)).name
      // Static, dynamic and side-effect imports, and vi.mock of one.
      const own = new RegExp(`(from\\s+|import\\s*\\(\\s*|mock\\(\\s*|import\\s+)['"]${name}/`)

      return files
        .filter((path) => path.startsWith(dir) && /\.tsx?$/.test(path) && own.test(read(path)))
        .map((path) => `${path}: imports its own package ${name}; use the module's # aliases`)
    })
}

export function reexportErrors({ path, text }) {
  if (
    !/^(?:(?:apps|packages)\/[^/]+\/src|modules\/[^/]+\/src\/(?:server\/use-cases|app\/use-cases|domain|app\/(?:web|bo)))\/.+\.tsx?$/.test(
      path,
    ) ||
    REEXPORTERS.some((r) => r.test(path))
  )
    return []

  return /^export (type )?(\*( as \w+)?|\{[^}]*\}) from /m.test(text)
    ? [`${path}: re-exports; import from the file that defines it`]
    : []
}
