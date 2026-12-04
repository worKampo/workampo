import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

const TODO = { todo: 'T1 of ticket 262' }
// A variable, so knip does not resolve the module before its task writes it; a static import once the todo goes.
const MODULE = './serve.mjs'
const load = () => import(MODULE)

// A real folder: outside/secret.txt next to root/, which holds index.html, a.txt, sub/index.html and café.txt.
let base
let root
let outside
before(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), 'serve-test-')))
  root = join(base, 'root')
  outside = join(base, 'outside')
  mkdirSync(join(root, 'sub'), { recursive: true })
  mkdirSync(join(root, 'empty'))
  mkdirSync(outside)
  writeFileSync(join(root, 'index.html'), '<p>root</p>')
  writeFileSync(join(root, 'a.txt'), 'a')
  writeFileSync(join(root, 'café.txt'), 'unicode')
  writeFileSync(join(root, 'sub', 'index.html'), '<p>sub</p>')
  writeFileSync(join(outside, 'secret.txt'), 'secret')
  writeFileSync(join(base, 'x'), 'beside the root')
})
after(() => rmSync(base, { recursive: true, force: true }))

const same = (actual, expected) => {
  assert.notEqual(actual, null, `expected ${expected}`)
  assert.equal(realpathSync.native(actual), realpathSync.native(expected))
}

test('serve: a file path resolves inside the root', TODO, async () => {
  const { resolveRequest } = await load()
  same(await resolveRequest(root, '/a.txt'), join(root, 'a.txt'))
  same(await resolveRequest(root, '/caf%C3%A9.txt'), join(root, 'café.txt'))
})

test('serve: a directory maps to its index.html, with or without the slash', TODO, async () => {
  const { resolveRequest } = await load()
  same(await resolveRequest(root, '/'), join(root, 'index.html'))
  same(await resolveRequest(root, '/sub/'), join(root, 'sub', 'index.html'))
  same(await resolveRequest(root, '/sub'), join(root, 'sub', 'index.html'))
})

test(
  'serve: a missing file or a directory without index.html is null: no listing',
  TODO,
  async () => {
    const { resolveRequest } = await load()
    assert.equal(await resolveRequest(root, '/missing.txt'), null)
    assert.equal(await resolveRequest(root, '/empty/'), null)
  },
)

// Drive paths are built from parts, so this file never holds a machine path.
const DRIVE = ['C', ':'].join('')
const ESCAPES = [
  '/../x',
  '/../outside/secret.txt',
  '/sub/../../x',
  '/%2e%2e/x',
  '/%2E%2E/x',
  '/.%2e/x',
  '/..%2fx',
  '/..%5cx',
  '/..\\x',
  '/%5c..%5cx',
  `/${DRIVE}/x`,
  `/${DRIVE}%5cx`,
  `${DRIVE}/x`,
  '//x',
  '/%2Fx',
  '\\\\server\\share\\x',
  '/a.txt%00.html',
  '/%E0%A4%A',
  '/%',
  '/%zz',
]

test(
  'serve: a path that escapes the root, absolute, a drive, a NUL or a malformed escape is null',
  TODO,
  async () => {
    const { resolveRequest } = await load()
    for (const path of ESCAPES) assert.equal(await resolveRequest(root, path), null, path)
  },
)

test('serve: a symlink that points out of the root is null', TODO, async (t) => {
  const { resolveRequest } = await load()
  try {
    symlinkSync(join(outside, 'secret.txt'), join(root, 'link.txt'), 'file')
    symlinkSync(outside, join(root, 'linkdir'), 'junction')
  } catch (error) {
    t.skip(`symlinks cannot be created here (${error.code})`)
    return
  }
  assert.equal(await resolveRequest(root, '/link.txt'), null)
  assert.equal(await resolveRequest(root, '/linkdir/secret.txt'), null)
})
