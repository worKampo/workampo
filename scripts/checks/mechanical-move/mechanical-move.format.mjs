// The two sides of every changed code file, formatted by Biome in one run, so that they compare byte
// for byte: the formatter keeps the meaning (ASI, operators, JSX text) and drops only the layout a
// longer path changes, and organizing the imports sorts them as the repo's formatter does. The
// configuration is the verifier's own, so no file of the branch decides what is formatted or how.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const FORMATTED = /\.(?:[cm]?[jt]sx?|jsonc?|css)$/

const CONFIG = {
  vcs: { enabled: false },
  // Above Biome's default size a file would be left unformatted, and its paths read as written.
  files: { ignoreUnknown: true, maxSize: 1 << 30 },
  formatter: { enabled: true, indentStyle: 'space', lineWidth: 80 },
  linter: { enabled: false },
  assist: { enabled: true, actions: { source: { organizeImports: 'on' } } },
  css: { parser: { tailwindDirectives: true } },
  json: { parser: { allowComments: true, allowTrailingCommas: true } },
}

// pairs: [{ ext, before, after }] -> the same pairs with both texts formatted, and `failed` when
// Biome cannot parse one of them: such a pair is refused, as its paths cannot be told from code.
export function formatPairs(pairs, { root = process.cwd() } = {}) {
  if (!pairs.length) return []
  const biome = createRequire(join(root, 'package.json')).resolve('@biomejs/biome/bin/biome')
  const dir = mkdtempSync(join(tmpdir(), 'mechanical-move-'))
  try {
    writeFileSync(join(dir, 'biome.json'), JSON.stringify(CONFIG))
    for (const side of ['before', 'after']) mkdirSync(join(dir, side))
    const path = ({ side, at, ext }) => join(dir, side, `${at}${ext}`)
    pairs.forEach(({ ext, before, after }, at) => {
      writeFileSync(path({ side: 'before', at, ext }), before)
      writeFileSync(path({ side: 'after', at, ext }), after)
    })
    const biomeOk = (args) => {
      try {
        execFileSync('node', [biome, ...args], { cwd: dir, stdio: 'ignore', maxBuffer: 1 << 30 })
        return true
      } catch {
        return false
      }
    }
    // One run for every file; only when it fails, one run per file finds which it could not parse.
    const isClean = biomeOk(['check', '--write', '--no-errors-on-unmatched', '.'])
    const parses = (file) => isClean || biomeOk(['format', file])

    return pairs.map(({ ext }, at) => {
      const [before, after] = ['before', 'after'].map((side) => path({ side, at, ext }))
      const failed = !parses(before) || !parses(after)
      return {
        ext,
        before: readFileSync(before, 'utf8'),
        after: readFileSync(after, 'utf8'),
        failed,
      }
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
