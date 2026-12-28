import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { slug, ticketFolder } from './folder.mjs'

test('a branch is named after its ticket, in five plain words', () => {
  assert.equal(slug('Añadir «Equipo» a la empresa, ya'), 'anadir-equipo-a-la-empresa')
})

test('what a cut left without a commit waits for its branch, and conflicts are for the agent', () => {
  const root = mkdtempSync(join(tmpdir(), 'pnpm-go-'))
  const [remote, dir] = [join(root, 'remote'), join(root, 'ticket')]
  const url = pathToFileURL(remote).href
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  const save = (text) => writeFileSync(join(dir, 'file.txt'), text)
  const commit = (text) => save(text) ?? git('commit', '-qam', text)
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', remote])
  execFileSync('git', ['clone', '-q', url, dir], { stdio: 'pipe' })
  git('config', 'user.name', 'test')
  git('config', 'user.email', 'test@example.com')
  save('one')
  git('add', '.')
  commit('one')
  git('push', '-q', 'origin', 'master')
  const folder = ticketFolder({ dir, main: dir, url, install() {}, auth: () => ({}) })

  folder.checkAuthor('test@example.com')
  assert.throws(() => folder.checkAuthor('project@example.com'), /no es el del proyecto/)
  folder.checkout('feature/1-a')
  save('half done')
  folder.checkout('feature/2-b')
  assert.equal(readFileSync(join(dir, 'file.txt'), 'utf8'), 'one')
  commit('from b')
  git('push', '-q', 'origin', 'HEAD:master')
  folder.checkout('feature/1-a')
  assert.equal(readFileSync(join(dir, 'file.txt'), 'utf8'), 'half done')
  const master = git('rev-parse', 'HEAD').trim()
  commit('from a')
  const own = git('rev-parse', 'HEAD').trim()
  assert.equal(folder.ownCommit(own.slice(0, 7)), own.slice(0, 8))
  assert.equal(folder.ownCommit(master), undefined)
  assert.equal(folder.mergeMaster(), false)
  assert.equal(folder.isClean(), false)
  rmSync(root, { recursive: true, force: true })
})

test('closing a ticket leaves nothing temporary of it, and touches nothing else', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pnpm-go-'))
  const folder = ticketFolder({ dir, main: dir, url: 'https://github.com/a/b.git' })
  folder.files(2).write('plan.md', 'halfway')
  const since = new Date(Date.now() - 1000)
  folder.files(1).write('run.log', 'x')
  for (const name of ['loose.png', 'queue.md', 'queue.lock'])
    writeFileSync(join(dir, '.work', name), 'x')
  const local = join(dir, 'apps', 'api', '.wrangler')
  for (const path of [
    join(dir, 'apps', 'web', 'test-results'),
    join(local, 'dev'),
    join(local, 'x'),
  ])
    mkdirSync(path, { recursive: true })
  folder.clean(1, new Date(Date.now() + 60_000))
  assert.deepEqual(readdirSync(local), ['dev', 'x'])
  folder.clean(1, since)
  assert.deepEqual(folder.leftovers(), ['2', 'loose.png'])
  assert.equal(folder.files(2).read('plan.md'), 'halfway')
  assert.equal(existsSync(join(dir, 'apps', 'web', 'test-results')), false)
  assert.deepEqual(readdirSync(local), ['dev'])
  rmSync(dir, { recursive: true, force: true })
})
