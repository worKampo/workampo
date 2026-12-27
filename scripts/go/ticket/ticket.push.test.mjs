import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { isNetwork, Stop } from './ticket.errors.mjs'
import { ticketFolder } from './ticket.git.mjs'

const branch = 'feature/1-token'
const what = { branch, number: 1 }

/** A real GitHub in a folder, the ticket's folder on its branch and another person's. */
function world(t) {
  const root = mkdtempSync(join(tmpdir(), 'pnpm-go-'))
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
  const [remote, dir, other] = ['remote', 'ticket', 'other'].map((name) => join(root, name))
  const url = pathToFileURL(remote).href
  const gitIn =
    (cwd) =>
    (...args) =>
      execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
  const clone = (path) => {
    execFileSync('git', ['clone', '-q', url, path], { stdio: 'pipe' })
    gitIn(path)('config', 'user.name', 'test')
    gitIn(path)('config', 'user.email', 'test@example.com')
  }
  const commitIn = (path) => (name) => {
    writeFileSync(join(path, `${name}.txt`), name)
    gitIn(path)('add', '.')
    gitIn(path)('commit', '-qm', name)
  }
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', remote])
  clone(dir)
  writeFileSync(join(dir, '.gitignore'), '.work/\n')
  commitIn(dir)('base')
  const git = gitIn(dir)
  git('push', '-q', 'origin', 'HEAD:master')
  clone(other)
  const folder = ticketFolder({ dir, main: dir, url, install() {}, auth: () => ({}) })
  folder.checkout(branch, 1)
  return {
    ...{ folder, git, dir, commit: commitIn(dir), hub: gitIn(remote) },
    ...{ others: gitIn(other), othersCommit: commitIn(other) },
    /** What GitHub's branch holds, and whether the local one is the same. */
    inHub: () => gitIn(remote)('ls-tree', '--name-only', branch).split('\n').slice(1),
    isSame: () => gitIn(remote)('rev-parse', branch) === git('rev-parse', 'HEAD'),
  }
}

test('a commit undone after it was pushed does not stop the next ones, nor comes back', (t) => {
  const { folder, git, dir, commit, hub, inHub, isSame } = world(t)
  commit('trial')
  folder.push(what)
  const trial = hub('rev-parse', branch)
  git('reset', '-q', '--hard', 'HEAD~1')
  commit('good')
  writeFileSync(join(dir, 'half.txt'), 'not in a commit')
  assert.equal(folder.push(what), git('rev-parse', 'HEAD'))
  assert.deepEqual(inHub(), ['base.txt', 'good.txt'])
  assert.ok(isSame())
  assert.equal(git('status', '--porcelain'), '?? half.txt')
  // Nothing was forced: what was undone is still in the history.
  hub('merge-base', '--is-ancestor', trial, branch)
  // And it can be undone again, also what joined them.
  git('reset', '-q', '--hard', 'HEAD~2')
  commit('better')
  folder.push(what)
  assert.deepEqual(inHub(), ['base.txt', 'better.txt', 'half.txt'])
})

test('a commit with its message corrected is pushed', (t) => {
  const { folder, git, commit, inHub, isSame } = world(t)
  commit('one')
  folder.push(what)
  git('commit', '-q', '--amend', '-m', 'one, well said')
  folder.push(what)
  assert.deepEqual(inHub(), ['base.txt', 'one.txt'])
  assert.ok(isSame())
})

test('a commit that pnpm go did not push stops it, by its name, and nothing is touched', (t) => {
  const { folder, git, commit, hub, others, othersCommit } = world(t)
  commit('one')
  folder.push(what)
  others('fetch', '-q', 'origin', branch)
  others('switch', '-q', '-c', branch, 'FETCH_HEAD')
  othersCommit('foreign')
  others('push', '-q', 'origin', branch)
  git('reset', '-q', '--hard', 'HEAD~1')
  commit('two')
  const before = [hub('rev-parse', branch), git('rev-parse', 'HEAD')]
  const isTold = (error) => error instanceof Stop && /: [0-9a-f]+ «foreign»$/.test(error.message)
  assert.throws(() => folder.push(what), isTold)
  assert.throws(() => folder.checkout(branch, 1), isTold)
  assert.deepEqual([hub('rev-parse', branch), git('rev-parse', 'HEAD')], before)
})

test('someone else’s commit is still brought in when nothing was undone', (t) => {
  const { folder, dir, commit, others, othersCommit } = world(t)
  commit('one')
  folder.push(what)
  others('fetch', '-q', 'origin', branch)
  others('switch', '-q', '-c', branch, 'FETCH_HEAD')
  othersCommit('foreign')
  others('push', '-q', 'origin', branch)
  folder.checkout(branch, 1)
  assert.ok(existsSync(join(dir, 'foreign.txt')))
})

test('cut right after undoing a commit, it goes on without it', (t) => {
  const { folder, git, dir, commit, inHub } = world(t)
  commit('one')
  commit('trial')
  folder.push(what)
  git('reset', '-q', '--hard', 'HEAD~1')
  folder.checkout(branch, 1)
  assert.equal(existsSync(join(dir, 'trial.txt')), false)
  folder.push(what)
  assert.deepEqual(inHub(), ['base.txt', 'one.txt'])
})

test('undoing the merge of master never undoes what master has', (t) => {
  const { folder, git, dir, commit, others, othersCommit, inHub } = world(t)
  commit('one')
  othersCommit('from-master')
  others('push', '-q', 'origin', 'master')
  assert.ok(folder.mergeMaster())
  folder.push(what)
  git('reset', '-q', '--hard', 'HEAD~1')
  commit('two')
  assert.equal(folder.push(what), null)
  assert.ok(folder.mergeMaster())
  folder.push(what)
  assert.deepEqual(inHub(), ['base.txt', 'from-master.txt', 'one.txt', 'two.txt'])
  assert.equal(readFileSync(join(dir, 'from-master.txt'), 'utf8'), 'from-master')
})

test('while Git is writing, joining waits for the next time', (t) => {
  const { folder, git, dir, commit, isSame } = world(t)
  commit('one')
  folder.push(what)
  git('commit', '-q', '--amend', '-m', 'again')
  const lock = join(dir, '.git', 'index.lock')
  writeFileSync(lock, '')
  assert.equal(folder.push(what), null)
  rmSync(lock)
  folder.push(what)
  assert.ok(isSame())
})

test('a refused push is not the network failing, even if its branch talks of a token', () => {
  const rejected = ` ! [rejected] HEAD -> ${branch} (fetch first)`
  assert.equal(isNetwork({ message: 'Command failed: git push', stderr: rejected }), false)
  assert.equal(isNetwork({ message: 'x', stderr: 'fatal: unable to access x: timed out' }), true)
  assert.equal(isNetwork({ message: 'GitHub GET issues/1: 502', status: 502 }), true)
})
