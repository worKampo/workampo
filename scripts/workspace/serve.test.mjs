import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { resolveRequest, serve } from './serve.mjs'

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

test('serve: a file path resolves inside the root', async () => {
  same(await resolveRequest(root, '/a.txt'), join(root, 'a.txt'))
  same(await resolveRequest(root, '/caf%C3%A9.txt'), join(root, 'café.txt'))
})

test('serve: a directory maps to its index.html, with or without the slash', async () => {
  same(await resolveRequest(root, '/'), join(root, 'index.html'))
  same(await resolveRequest(root, '/sub/'), join(root, 'sub', 'index.html'))
  same(await resolveRequest(root, '/sub'), join(root, 'sub', 'index.html'))
})

test('serve: a missing file or a directory without index.html is null: no listing', async () => {
  assert.equal(await resolveRequest(root, '/missing.txt'), null)
  assert.equal(await resolveRequest(root, '/empty/'), null)
})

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

test('serve: a path that escapes the root, absolute, a drive, a NUL or a malformed escape is null', async () => {
  for (const path of ESCAPES) assert.equal(await resolveRequest(root, path), null, path)
})

test('serve: a file symlink that points out of the root is null', async (t) => {
  try {
    symlinkSync(join(outside, 'secret.txt'), join(root, 'link.txt'), 'file')
  } catch (error) {
    t.skip(`file symlinks cannot be created here (${error.code})`)
    return
  }
  assert.equal(await resolveRequest(root, '/link.txt'), null)
})

test('serve: a directory link (a junction on Windows) that points out of the root is null', async () => {
  symlinkSync(outside, join(root, 'linkdir'), 'junction')
  assert.equal(await resolveRequest(root, '/linkdir/secret.txt'), null)
  assert.equal(await resolveRequest(root, '/linkdir'), null)
})

// The server itself, over HTTP: one bad request never stops it.
const get = (port, { path, headers = {} }) =>
  new Promise((done, fail) => {
    const request = httpRequest({ host: '127.0.0.1', port, path, headers }, (response) => {
      let body = ''
      response.on('data', (chunk) => {
        body += chunk
      })
      response.on('end', () => done({ status: response.statusCode, body }))
    })
    request.on('error', fail)
    request.end()
  })

test('serve: a URL that cannot be parsed is a 400 and the server keeps answering', async () => {
  const server = await serve(root, 0)
  try {
    const { port } = server.address()
    assert.equal((await get(port, { path: '//%' })).status, 400)
    assert.deepEqual(await get(port, { path: '/a.txt' }), { status: 200, body: 'a' })
  } finally {
    server.close()
  }
})

test('serve: another Host is a 421; localhost and 127.0.0.1 are served', async () => {
  const server = await serve(root, 0)
  try {
    const { port } = server.address()
    assert.equal(
      (await get(port, { path: '/a.txt', headers: { Host: `evil.example:${port}` } })).status,
      421,
    )
    assert.equal(
      (await get(port, { path: '/a.txt', headers: { Host: `localhost:${port}` } })).status,
      200,
    )
  } finally {
    server.close()
  }
})

test('serve: a root that is gone is a 404, not a crash', () => {
  assert.equal(resolveRequest(join(base, 'gone'), '/a.txt'), null)
})
