// The verifier run on two sides given as { path: text }, shared by its test files.
import { mechanicalErrors } from './mechanical-move.mjs'

export const UI = 'packages/ui/src/forms/editing'
export const PKG = 'packages/ui/package.json'
export const pkg = (exports) => JSON.stringify({ name: '@workampo/ui', exports })

// Two sides as { path: text }; the changes are derived the way git reports them.
export function verify({ before, after, renames = {} }) {
  const moved = new Set(Object.keys(renames))
  const targets = new Set(Object.values(renames))
  const changes = [
    ...Object.entries(renames).map(([from, to]) => ({
      status: 'R',
      from,
      to,
      same: before[from] === after[to],
    })),
    ...Object.keys(after)
      .filter((path) => !targets.has(path))
      .map((path) =>
        path in before
          ? { status: 'M', from: path, to: path, same: before[path] === after[path] }
          : { status: 'A', from: path, to: path, same: false },
      ),
    ...Object.keys(before)
      .filter((path) => !(path in after) && !moved.has(path))
      .map((path) => ({ status: 'D', from: path, to: path, same: false })),
  ]

  return mechanicalErrors({
    changes,
    oldFiles: Object.keys(before),
    newFiles: Object.keys(after),
    readOld: (path) => before[path],
    readNew: (path) => after[path],
  })
}
