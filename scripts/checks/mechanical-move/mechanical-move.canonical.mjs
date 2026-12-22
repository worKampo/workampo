// A file's text with every path it writes replaced by the file or folder it names after the move, so
// two sides compare equal when only paths changed (code once formatted, other text by its lines).
import { resolve } from './mechanical-move.paths.mjs'

// A run of path characters with at least one slash: './x', '#app/a', '@workampo/ui/forms', 'scripts/'.
// A name already given (⟦…⟧) is kept as it is. A run next to a backslash or before a `$` is a
// regular expression (`/open\./`, `/scripts\/deploy/`, `/e2e$/`), not a path, unless the backslash
// is a string escape (`\n`, `\r`, `\t`, `\"`, `\'`) or the `$` opens a template hole (`./data/${n}.json`).
const TOKEN =
  /⟦[^⟧]*⟧|(?<![\\\w@#.~/-])[\w@#.~-]*\/[\w@#.~/-]*(?![\w@#.~/-]|\\(?![nrt"'])|\$(?!\{))/g
const LINK = /\]\(([^)\s#]+)/g

function replacePaths(text, { tree, from, mapTarget }) {
  // Only the file a path names may change, never how it is written (its shape).
  const named = (spec, written = spec) => {
    const target = resolve(tree, { from, spec, written })
    const mapped = target && mapTarget(target)

    return mapped ? `⟦${mapped.kind}:${mapped.path}:${target.shape}⟧` : null
  }
  // A markdown link is relative to its file even without "./".
  const linked = from.endsWith('.md')
    ? text.replace(LINK, (whole, spec) => {
        const relative = /^(?:\.{1,2}\/|[a-z]+:|\/)/.test(spec) ? spec : `./${spec}`
        const name = named(relative, spec)

        return name ? `](${name}` : whole
      })
    : text

  return linked.replace(TOKEN, (token) => {
    if (token.startsWith('⟦') || /^\/+$/.test(token)) return token
    const hash = token.startsWith('#') ? -1 : token.indexOf('#')
    const spec = hash < 0 ? token : token.slice(0, hash)
    const name = spec.includes('/') ? named(spec) : null

    return name ? name + (hash < 0 ? '' : token.slice(hash)) : token
  })
}

// Other text compares line by line, as it is, except a markdown table's row: its cells are padded to
// the longest one, so a longer path pads the others.
export function plainText(text, path) {
  if (!path.endsWith('.md')) return text
  return text
    .split('\n')
    .map((line) =>
      /^\s*\|/.test(line) ? line.replace(/ {2,}/g, ' ').replace(/-{3,}/g, '---').trimEnd() : line,
    )
    .join('\n')
}

export function canonical(text, context) {
  return replacePaths(text, context)
}

// The first line where two texts differ, or null when they are equal.
export function difference(before, after) {
  if (before === after) return null
  const [old, now] = [before.split('\n'), after.split('\n')]
  let at = 0
  while (old[at] === now[at]) at++
  const show = (line) => JSON.stringify((line ?? '(end)').trim().slice(0, 100))

  return `line ${at + 1} differs: -${show(old[at])} +${show(now[at])}`
}
