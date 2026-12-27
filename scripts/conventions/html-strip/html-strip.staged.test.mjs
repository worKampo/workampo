// The program of the pre-commit, in a repo of its own: only what goes in the commit counts.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const FOLDER = 'scripts/conventions/html-strip'
const BAD = "export const strip = (text) => text.replace(/<[^>]+>/g, '')\n"
const GOOD = "export const spaces = (text) => text.replaceAll('_', ' ')\n"

// A hook exports GIT_DIR and GIT_INDEX_FILE, which would point at the real repo.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
)
const repo = mkdtempSync(join(tmpdir(), 'html-strip-'))
const git = (...args) => execFileSync('git', args, { cwd: repo, env, stdio: 'pipe' })
const check = () =>
  spawnSync(process.execPath, [join(repo, FOLDER, 'html-strip.staged.mjs')], {
    cwd: repo,
    env,
    encoding: 'utf8',
  })

before(() => {
  git('init', '--quiet')
  mkdirSync(join(repo, FOLDER), { recursive: true })
  for (const name of ['html-strip.mjs', 'html-strip.staged.mjs'])
    copyFileSync(fileURLToPath(new URL(name, import.meta.url)), join(repo, FOLDER, name))
  writeFileSync(join(repo, 'scripts/bad.mjs'), BAD)
  writeFileSync(join(repo, 'scripts/good.mjs'), GOOD)
})

after(() => rmSync(repo, { recursive: true, force: true, maxRetries: 5 }))

test('a bad file stops the commit only when it goes in it', () => {
  git('add', 'scripts/good.mjs')
  const outside = check()
  assert.equal(outside.status, 0, outside.stderr)
  assert.equal(outside.stderr, '')

  git('add', 'scripts/bad.mjs')
  const inside = check()
  assert.equal(inside.status, 1, inside.stderr)
  assert.match(inside.stderr, /^scripts\/bad\.mjs:1: .*split the text/)
})
