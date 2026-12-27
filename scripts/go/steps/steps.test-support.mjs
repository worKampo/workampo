import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ticketFolder } from '../folder/folder.mjs'

const HOOK = fileURLToPath(new URL('../../git/message/message.mjs', import.meta.url))
export const branch = 'feature/1-token'
export const plan = ['One', 'Two', 'Three', 'Four'].map((name) => `- [ ] ${name}\n`).join('')

/** A real repository on the branch of ticket 1, where each commit passes the real check. */
export function world(t) {
  const root = mkdtempSync(join(tmpdir(), 'pnpm-go-'))
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
  const [remote, dir] = ['remote', 'ticket'].map((name) => join(root, name))
  const url = pathToFileURL(remote).href
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', remote])
  const user = ['-c', 'user.name=test', '-c', 'user.email=test@example.com']
  execFileSync('git', ['clone', '-q', ...user, url, dir], { stdio: 'pipe' })
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim()
  writeFileSync(join(dir, '.gitignore'), '.work/\n')
  git('add', '.')
  git('commit', '-qm', 'base')
  git('push', '-q', 'origin', 'HEAD:master')
  const folder = ticketFolder({ dir, main: dir, url, install() {}, auth: () => ({}) })
  folder.checkout(branch, 1)
  const hooks = join(dir, '.git', 'hooks')
  mkdirSync(hooks, { recursive: true })
  // The computer may have its own for every repository.
  git('config', 'core.hooksPath', hooks)
  const hook = `#!/bin/sh\nexec node "${HOOK.replaceAll('\\', '/')}" "$1"\n`
  writeFileSync(join(hooks, 'commit-msg'), hook, { mode: 0o755 })
  const files = folder.files(1)
  let count = 0

  return {
    ...{ dir, git, folder, files },
    /** One more line in the diary. */
    tell: (text) => files.write('diary.md', `${files.read('diary.md')}✓ ${text}\n`),
    /** Makes a commit that says `step`: why it was refused, or null. */
    commit(step) {
      writeFileSync(join(dir, 'file.txt'), String(++count))
      git('add', '.')
      try {
        git('commit', '-qm', `feat: change ${count}`, ...(step ? ['-m', `Step: ${step}`] : []))
        return null
      } catch (error) {
        return error.stderr
      }
    },
  }
}
