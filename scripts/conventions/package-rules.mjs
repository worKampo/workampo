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
