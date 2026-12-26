// Before a commit, the rules of check-pr that would mean writing it again: its author and its emails.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { createContext } from './pr.context.mjs'
import { runChecks } from './pr.mjs'
import { author, emails } from './pr.rules.mjs'

const project = parse(readFileSync(new URL('../../../project.yaml', import.meta.url), 'utf8'))
const ident = execFileSync('git', ['var', 'GIT_AUTHOR_IDENT'], { encoding: 'utf8' })
const ctx = createContext({
  env: {},
  commitEmail: project.github.commitEmail,
  range: ['--cached'],
})
ctx.isRenovate = () => false
ctx.commits = () => [{ sha: 'commit', email: ident.match(/<(.*)>/)[1] }]
process.exitCode = runChecks([author, emails], { ctx }) ? 1 : 0
