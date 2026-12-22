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
  files: { ignoreUnknown: true },
  formatter: { enabled: true, indentStyle: 'space', lineWidth: 80 },
  linter: { enabled: false },
  assist: { enabled: true, actions: { source: { organizeImports: 'on' } } },
  css: { parser: { tailwindDirectives: true } },
  json: { parser: { allowComments: true, allowTrailingCommas: true } },
}

// pairs: [{ ext, before, after }] -> the same pairs with both texts formatted. A text Biome cannot
// parse stays as it was, so it compares only when it is equal.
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
    try {
      execFileSync('node', [biome, 'check', '--write', '--no-errors-on-unmatched', '.'], {
        cwd: dir,
        stdio: 'ignore',
        maxBuffer: 1 << 30,
      })
    } catch {
      // Files Biome could not parse are left as they were; the others are written.
    }

    return pairs.map(({ ext }, at) => ({
      ext,
      before: readFileSync(path({ side: 'before', at, ext }), 'utf8'),
      after: readFileSync(path({ side: 'after', at, ext }), 'utf8'),
    }))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
