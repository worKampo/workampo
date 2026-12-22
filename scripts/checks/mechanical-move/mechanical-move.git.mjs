// What the verifier reads from git: the branch's changes against its base, with renames, the files of
// both sides and the texts it needs, read in one `git cat-file --batch`.
import { execFileSync } from 'node:child_process'

const git = (args, options = {}) =>
  execFileSync('git', args, { maxBuffer: 1 << 30, encoding: 'utf8', ...options })

const listFiles = (ref) =>
  git(['ls-tree', '-r', '-z', '--name-only', ref]).split('\0').filter(Boolean)

// [{ status: 'R' | 'M' | 'A' | 'D' | …, from, to, same, modes }] from `git diff --raw -z`.
export function parseRaw(raw) {
  const parts = raw.split('\0')
  const changes = []
  for (let i = 0; i < parts.length - 1; ) {
    const [modeBefore, modeAfter, before, after, code] = parts[i].slice(1).split(' ')
    const status = code[0]
    const from = parts[i + 1]
    const to = status === 'R' || status === 'C' ? parts[i + 2] : from
    const modes = [modeBefore, modeAfter]
    changes.push({ status, from, to, same: before === after, modes })
    i += status === 'R' || status === 'C' ? 3 : 2
  }

  return changes
}

// The texts of `ref:path` pairs, by that key; a missing one is absent.
// A path with a line break is never read (the batch is one key per line): the verifier refuses it.
function readBatch(all) {
  const keys = all.filter((key) => !key.includes('\n'))
  if (!keys.length) return new Map()
  // No encoding: the sizes git gives are in bytes, so the output is read as a Buffer.
  const input = Buffer.from(`${keys.join('\n')}\n`)
  const out = git(['cat-file', '--batch'], { input, encoding: undefined })
  const texts = new Map()
  let at = 0
  for (const key of keys) {
    const end = out.indexOf(10, at)
    const header = out.subarray(at, end).toString('utf8')
    at = end + 1
    if (header.endsWith(' missing')) continue
    const size = Number(header.split(' ')[2])
    texts.set(key, out.subarray(at, at + size).toString('utf8'))
    at += size + 1
  }

  return texts
}

export function readMove({ base, head }) {
  const changes = parseRaw(
    git(['diff', '--raw', '-z', '--no-abbrev', '--find-renames=50%', '-l0', base, head]),
  )
  const oldFiles = listFiles(base)
  const newFiles = listFiles(head)
  const isPackage = (path) =>
    path.endsWith('package.json') || path === 'docs/procedures/critical-paths.md'
  const oldKeys = [
    ...changes.filter((c) => c.status !== 'A').map((c) => c.from),
    ...oldFiles.filter(isPackage),
  ].map((path) => `${base}:${path}`)
  const newKeys = [
    ...changes.filter((c) => c.status !== 'D').map((c) => c.to),
    ...newFiles.filter(isPackage),
  ].map((path) => `${head}:${path}`)
  const texts = readBatch([...new Set([...oldKeys, ...newKeys])])

  return {
    changes,
    oldFiles,
    newFiles,
    readOld: (path) => texts.get(`${base}:${path}`),
    readNew: (path) => texts.get(`${head}:${path}`),
  }
}

export const mergeBase = ({ ref, head }) => git(['merge-base', ref, head]).trim()
