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

// A module's public key is its file's path under src/, so a reader finds the file from the import (ADR-0079).
export function moduleExportKeyErrors({ path, text }) {
  if (!/^modules\/[^/]+\/package\.json$/.test(path)) return []

  return Object.entries(JSON.parse(text).exports ?? {})
    .filter(
      ([key, value]) => ![`./src/${key.slice(2)}.ts`, `./src/${key.slice(2)}.tsx`].includes(value),
    )
    .map(
      ([key, value]) => `${path}: exports "${key}" must name its path under src/, not "${value}"`,
    )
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
    !/^(?:(?:apps|packages)\/[^/]+\/src|modules\/[^/]+\/src\/(?:server\/use-cases|app\/use-cases|domain|app\/web))\/.+\.tsx?$/.test(
      path,
    ) ||
    REEXPORTERS.some((r) => r.test(path))
  )
    return []

  return /^export (type )?(\*( as \w+)?|\{[^}]*\}) from /m.test(text)
    ? [`${path}: re-exports; import from the file that defines it`]
    : []
}
