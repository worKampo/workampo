// Runs the mechanical-move verifier as the merge base has it, never as the branch under review has
// it: its files are taken from the base into a temporary folder and run from there against the
// branch (ADR-0106 §5). Used by `pnpm check:mechanical`, `pnpm work pr` and CI (the `mechanical`
// label, scripts/checks/pull-request/mechanical/mechanical.mjs).
//   node scripts/checks/mechanical-move/mechanical-move.base.mjs [--base <ref>] [--head <ref>]
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FOLDER = 'scripts/checks/mechanical-move'

const git = (args, cwd) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 30, stdio: 'pipe' })

// { ok, output }: the verifier's verdict on head against base, run from base's copy of it.
export function verifyAtBase({ base = 'origin/master', head = 'HEAD', cwd = process.cwd() } = {}) {
  const at = git(['merge-base', base, head], cwd).trim()
  const files = git(['ls-tree', '--name-only', `${at}:${FOLDER}`], cwd)
    .split('\n')
    .filter((name) => name.endsWith('.mjs') && !name.includes('.test.'))
  if (!files.includes('mechanical-move.mjs'))
    return { ok: false, output: `the base ${at.slice(0, 8)} has no mechanical-move verifier` }
  const dir = mkdtempSync(join(tmpdir(), 'mechanical-move-base-'))
  try {
    for (const name of files)
      writeFileSync(join(dir, name), git(['show', `${at}:${FOLDER}/${name}`], cwd))
    const args = [join(dir, 'mechanical-move.mjs'), '--base', at, '--head', head]
    try {
      return {
        ok: true,
        output: execFileSync('node', args, { cwd, encoding: 'utf8', stdio: 'pipe' }),
      }
    } catch (error) {
      return { ok: false, output: `${error.stdout ?? ''}${error.stderr ?? ''}` }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function main(argv) {
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined)
  const { ok, output } = verifyAtBase({ base: option('--base'), head: option('--head') })
  process[ok ? 'stdout' : 'stderr'].write(output.endsWith('\n') ? output : `${output}\n`)
  process.exit(ok ? 0 : 1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
