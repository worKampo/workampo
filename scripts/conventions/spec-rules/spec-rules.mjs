// The living specs (modules/_core/docs/README.md): which domains they name.
const SPEC = /^modules\/_core\/docs\/(?:([^/]+)\/.+|([^/]+))\.md$/

/** The domains: each spec file, or folder of specs, of modules/_core/docs/. */
export function specDomains(files) {
  const names = files.flatMap((path) => {
    const spec = path.match(SPEC)

    return spec ? [spec[1] ?? spec[2]] : []
  })

  return [...new Set(names)].filter((name) => name !== 'README')
}
