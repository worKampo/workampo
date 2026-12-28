// The living specs (modules/_core/docs/README.md): which domains they name and how long they are.
const SPEC = /^modules\/_core\/docs\/(?:([^/]+)\/.+|([^/]+))\.md$/
const MAX_LINES = 500

export const isSpec = (path) => SPEC.test(path)

/** The domains: each spec file, or folder of specs, of modules/_core/docs/. */
export function specDomains(files) {
  const names = files.flatMap((path) => {
    const spec = path.match(SPEC)

    return spec ? [spec[1] ?? spec[2]] : []
  })

  return [...new Set(names)].filter((name) => name !== 'README')
}

export function specLengthErrors({ path, text }) {
  if (!isSpec(path)) return []
  const count = text.replace(/\n$/, '').split('\n').length

  return count > MAX_LINES
    ? [`${path}: ${count} lines, more than ${MAX_LINES}; split it by topic`]
    : []
}
