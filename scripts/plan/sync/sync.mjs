// Writes .work/tasks.md as the issue checklist between markers (ADR-0092, ADR-0094), as the agents' App
// (ADR-0093): GH_TOKEN from the environment, else the App's own token; never the person's gh login.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ensureAppToken } from '../../work/github/identity.mjs'
import { parseTasks } from '../_shared/tasks.mjs'

const START = '<!-- tasks:start -->'
const END = '<!-- tasks:end -->'

export function renderBlock(tasks) {
  const lines = tasks.map(({ id, title, status }) => {
    if (status === 'done') return `- [x] ${id} · ${title}`
    return `- [ ] ${id} · ${title}${status === 'doing' ? ' · 🔄 in progress' : ''}`
  })
  return [START, ...lines, END].join('\n')
}

export function applyBlock(body, block) {
  const text = body.replace(/\r\n/g, '\n')
  const from = text.indexOf(START)
  const to = text.indexOf(END)
  if (from !== -1 && to > from) return text.slice(0, from) + block + text.slice(to + END.length)
  return `${text.trimEnd()}\n\n## Tasks\n\n${block}\n`
}

const USAGE = 'usage: plan:sync <issue> [file=.work/tasks.md] [--dry-run]'

// Strict: a misspelled flag such as --dryrun must stop the run, not edit the issue for real.
export function parseSyncArgs(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    options: { 'dry-run': { type: 'boolean', default: false } },
    allowPositionals: true,
  })
  const [issue, file = '.work/tasks.md', ...extra] = positionals
  if (!/^\d+$/.test(issue ?? '') || extra.length) throw new Error(USAGE)
  return { issue, file, dryRun: values['dry-run'] }
}

// io: { env, run(file, args, options), readFile(path), log(text) }. ensureAppToken throws before any gh call.
export function syncIssue(io, { issue, file, dryRun }) {
  ensureAppToken(io)
  const block = renderBlock(parseTasks(io.readFile(file)).tasks)
  const current = io
    .run('gh', ['issue', 'view', issue, '--json', 'body', '--jq', '.body'])
    .replace(/\r\n/g, '\n')
    .replace(/\n$/, '')
  const next = applyBlock(current, block)
  if (dryRun) io.log(next)
  else if (next.trimEnd() === current.trimEnd()) io.log(`#${issue} already up to date`)
  else {
    io.run('gh', ['issue', 'edit', issue, '--body-file', '-'], { input: next })
    io.log(`#${issue} checklist updated`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let parsed
  try {
    parsed = parseSyncArgs(process.argv.slice(2))
  } catch (error) {
    console.error(
      error.message === USAGE
        ? USAGE
        : `${error.message}
${USAGE}`,
    )
    process.exit(2)
  }
  const io = {
    env: process.env,
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (file, args, options) => execFileSync(file, args, { encoding: 'utf8', ...options }),
    readFile: (path) => readFileSync(path, 'utf8'),
    log: console.log,
  }
  try {
    syncIssue(io, parsed)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
