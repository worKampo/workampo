// Before a commit, html-strip over the files that go in it: CodeQL would only say it with the PR open.
// It reads the disk, where lefthook leaves only what is staged.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { htmlStripErrors, isHtmlStripScope } from './html-strip.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=d', '-z'], {
  cwd: ROOT,
  encoding: 'utf8',
})
const errors = staged
  .split('\0')
  .filter(isHtmlStripScope)
  .flatMap((path) => htmlStripErrors({ path, text: readFileSync(`${ROOT}${path}`, 'utf8') }))

for (const error of errors) console.error(error)
if (errors.length) process.exitCode = 1
