// The mechanical-move verifier (ADR-0106): a branch only renames files and changes the paths written
// in them (imports, exports, links, configuration), with no other line touched. Such a PR does not count
// for the 100-file limit and does not wait for CodeRabbit; the verifier and CI are enough.
//   node scripts/checks/mechanical-move/mechanical-move.mjs [--base <ref>] [--head <ref>]
// (defaults origin/master and HEAD). `pnpm check:mechanical` runs it as the base has it
// (mechanical-move.base.mjs), so a branch cannot bring its own verifier.
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { canonical, difference, plainText } from './mechanical-move.canonical.mjs'
import { FORMATTED, formatPairs } from './mechanical-move.format.mjs'
import { mergeBase, readMove } from './mechanical-move.git.mjs'
import { makeTree } from './mechanical-move.paths.mjs'
import { moveRuleErrors } from './mechanical-move.rules.mjs'

// Lists that may only lose entries in a mechanical move: the zones still to reorganize.
export const SHRINK_ONLY = ['scripts/conventions/piece-folders/piece-folders.pending.json']

function shrinks(before, after) {
  try {
    const [old, now] = [JSON.parse(before), JSON.parse(after)]

    return Array.isArray(old) && Array.isArray(now) && now.every((entry) => old.includes(entry))
  } catch {
    return false
  }
}

// Where a folder of the old side went: itself when it is still there, else the one folder its files
// moved to keeping their places inside it.
function folderOf(dir, { oldTree, newTree, renames }) {
  if (dir === '.' || newTree.dirs.has(dir)) return dir
  const images = new Set()
  for (const file of oldTree.files) {
    if (!file.startsWith(`${dir}/`)) continue
    const to = renames.get(file)
    const rest = file.slice(dir.length)
    if (!to?.endsWith(rest)) return null
    images.add(to.slice(0, to.length - rest.length))
  }

  return images.size === 1 ? [...images][0] : null
}

// Both sides of a change with every path named by the file it means after the move; `raw` gives the
// texts to read instead of the files (code already formatted).
function sideTexts({ from, to }, { sides, raw = {} }) {
  const { oldTree, newTree, renames, readOld, readNew } = sides
  const mapTarget = ({ kind, path }) => {
    if (kind === 'dir') {
      const dir = folderOf(path, sides)
      return dir && { kind, path: dir }
    }
    const moved = renames.get(path) ?? (newTree.files.has(path) ? path : null)
    return moved && { kind, path: moved }
  }
  const identity = (target) => target

  return {
    before: canonical(raw.before ?? readOld(from) ?? '', { tree: oldTree, from, mapTarget }),
    after: canonical(raw.after ?? readNew(to) ?? '', {
      tree: newTree,
      from: to,
      mapTarget: identity,
    }),
  }
}

// Pairs an added file with a deleted one git did not see as a rename, by their texts with the paths
// named and no whitespace; the pair is then compared like any other.
function pairLeftovers(changes, sides) {
  const key = (text) => text.replace(/\s+/g, '')
  const added = changes.filter((c) => c.status === 'A')
  const keys = added.map(({ to }) => key(sideTexts({ from: to, to }, { sides }).after))
  const pairs = []
  for (const gone of changes.filter((c) => c.status === 'D')) {
    const at = keys.indexOf(key(sideTexts({ from: gone.from, to: gone.from }, { sides }).before))
    if (at < 0) continue
    const modes = [gone.modes?.[0], added[at].modes?.[1]]
    pairs.push({ status: 'R', from: gone.from, to: added[at].to, same: null, modes })
    keys[at] = null
  }

  return pairs
}

// A file of a text format is compared as text even when it writes a NUL or U+FFFD; only another
// format is binary, and moves unchanged.
const TEXT = /\.(?:md|ya?ml|sh|html|svg|txt|toml|sql)$/
const isBinary = (text, path) =>
  !FORMATTED.test(path) && !TEXT.test(path) && /[\0\uFFFD]/.test(text ?? '')

// The errors of one change before its texts are compared, or the pair of texts to compare.
function judge(change, { sides, paired }) {
  const { status, from, to, same } = change
  const { readOld, readNew } = sides
  if ((status === 'A' || status === 'D') && paired.has(from)) return {}
  if (status === 'A') return { error: `${to}: added, not moved` }
  if (status === 'D') return { error: `${from}: deleted, not moved` }
  if (status !== 'R' && status !== 'M') return { error: `${to}: change of kind ${status}` }
  const [old, now] = [readOld(from), readNew(to)]
  if ([old, now].some((text) => /[⟦⟧]/.test(text ?? '')))
    return { error: `${to}: writes ⟦ or ⟧, which the verifier uses to name paths` }
  if (isBinary(old, from) || isBinary(now, to))
    return same ? {} : { error: `${to}: a binary file changes` }
  if (same === false && old === now)
    return { error: `${to}: its bytes change where the text cannot show it` }
  // Code Biome is told not to format keeps `a/b` as written, where it may divide.
  if (
    FORMATTED.test(to) &&
    old !== now &&
    /biome-ignore(?:-all|-start)?[^:\n]*\bformat\b/.test(old + now)
  )
    return { error: `${to}: Biome may not format it; move it with its text unchanged` }
  // In shell `a/b` may divide, and its syntax is not parsed here: a script moves only unchanged.
  if (/\.(?:sh|bash)$/.test(to) && old !== now)
    return { error: `${to}: a shell script changes; move it with its text unchanged` }
  if (status === 'M' && SHRINK_ONLY.includes(to))
    return shrinks(old, now) ? {} : { error: `${to}: may only lose entries` }

  return { texts: { change, to, before: old ?? '', after: now ?? '' } }
}

export function mechanicalErrors({ changes, oldFiles, newFiles, readOld, readNew }) {
  const renames = new Map(changes.filter((c) => c.status === 'R').map((c) => [c.from, c.to]))
  const sides = {
    oldTree: makeTree(oldFiles, readOld),
    newTree: makeTree(newFiles, readNew),
    renames,
    readOld,
    readNew,
  }
  const pairs = pairLeftovers(changes, sides)
  for (const { from, to } of pairs) renames.set(from, to)
  const paired = new Set(pairs.flatMap(({ from, to }) => [from, to]))
  const verdicts = [...changes, ...pairs].map((change) => judge(change, { sides, paired }))
  const errors = verdicts.flatMap(({ error }) => (error ? [error] : []))
  const compared = verdicts.flatMap(({ texts }) => (texts ? [texts] : []))
  // Code is formatted before its paths are named, so `a/b` is already `a / b` when it is an operator,
  // and again after, so a longer path wraps the same; other text has its paths named as it is.
  const code = compared.filter(({ to }) => FORMATTED.test(to))
  const format = (pairs) =>
    formatPairs(pairs.map(({ to, before, after }) => ({ ext: extname(to), before, after })))
  const first = format(code)
  const named = code.map((pair, at) => ({
    to: pair.to,
    ...sideTexts(pair.change, { sides, raw: first[at] }),
  }))
  const second = format(named)
  for (const [at, pair] of code.entries()) {
    const isParsed = !first[at].failed && !second[at].failed
    Object.assign(pair, isParsed ? second[at] : { why: 'Biome cannot parse it' })
  }
  for (const pair of compared.filter(({ to }) => !FORMATTED.test(to)))
    Object.assign(pair, sideTexts(pair.change, { sides }))
  for (const { to, before, after, why: refused } of compared) {
    const why =
      refused ??
      (FORMATTED.test(to)
        ? difference(before, after)
        : difference(plainText(before, to), plainText(after, to)))
    if (why) errors.push(`${to}: ${why}`)
  }
  const all = [...changes, ...pairs]
  errors.push(...moveRuleErrors({ changes: all, renames, oldFiles, readOld, readNew }))

  return { errors, renamed: renames.size }
}

function main(argv) {
  const option = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback)
  const head = option('--head', 'HEAD')
  const base = mergeBase({ ref: option('--base', 'origin/master'), head })
  const { errors, renamed } = mechanicalErrors(readMove({ base, head }))
  if (!renamed) errors.unshift('no file is renamed')
  if (errors.length) {
    console.error(`Not a mechanical move (ADR-0106): ${errors.length} findings.`)
    for (const error of errors.slice(0, 40)) console.error(`  ${error}`)
    process.exit(1)
  }
  console.log(`Mechanical move: ${renamed} files renamed, only paths changed (ADR-0106).`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
