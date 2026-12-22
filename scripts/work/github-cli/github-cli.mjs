const BRANCH_TICKET = /^(?:feature|bugfix|hotfix)\/(\d+)-/

export const PROGRESS_FILE = '.work/PROGRESS.md'
// Where `pnpm work start` keeps the ticket's PRD, read from GitHub when the ticket starts, so
// `pnpm work commit` builds the PRD trailer without reading GitHub.
export const prdKey = (branch) => `branch.${branch}.workampoPrd`
// The ticket's temporaries: git-ignored (plan of 2026-12-19), so a folder may keep another ticket's.
export const WORK_FILES = [PROGRESS_FILE, '.work/plan.md', '.work/tasks.md']

/** Whether a progress text is ticket `number`'s: its first line names `Ticket #<n> `. */
export const isProgressOf = (text, number) =>
  typeof text === 'string' && text.includes(`Ticket #${number} `)

export function ticketFromBranch(branch) {
  const match = branch?.match(BRANCH_TICKET)
  return match ? Number(match[1]) : null
}

export function commentAuthor(comment) {
  return comment.user?.login ?? null
}

// Anyone can comment on the public repo: only comments by the App or the project account are read,
// so a stranger's comment cannot feed instructions to an agent. The type is checked because
// anyone can register the App's bare name as a user; only the REST API tells users from bots.
export function trustedAuthors(config) {
  return [
    { login: config.github.account, type: 'User' },
    { login: `${config.github.agentsApp.name}[bot]`, type: 'Bot' },
  ]
}

// Who may ask CodeRabbit's review: the trusted authors and, when configured, the machine account
// (ADR-0093), whose request is the one CodeRabbit follows in the no-customers mode.
export function requesters(config) {
  const machine = config.github.machineAccount

  return [...trustedAuthors(config).map((a) => a.login), ...(machine ? [machine] : [])]
}

// REST serves the comments of issues and PRs alike; `gh ... --json comments` hides the author type.
export function readComments(io, { repository, number }) {
  const lines = io.run('gh', [
    'api',
    `repos/${repository}/issues/${number}/comments`,
    '--paginate',
    '--jq',
    '.[]',
  ])
  return lines
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

export function isHeadedBy(comment, { heading, authors }) {
  const firstLine = (comment.body ?? '').split('\n')[0]
  const { login, type } = comment.user ?? {}
  return authors.some((a) => a.login === login && a.type === type) && heading.test(firstLine)
}

export const PROGRESS_HEADING = /^\s*#{1,6}\s*Progress\s*$/

export function latestProgress(comments, authors) {
  return (
    (comments ?? []).findLast((c) => isHeadedBy(c, { heading: PROGRESS_HEADING, authors })) ?? null
  )
}

export function progressSource(comment, where) {
  return `From the "Progress" comment by ${commentAuthor(comment)} on ${where}`
}

export function tryRun(io, { command, args }) {
  try {
    return io.run(command, args)
  } catch {
    return null
  }
}

export function ghJson(io, args) {
  return JSON.parse(io.run('gh', args))
}

export function readBranches(io) {
  const branches = new Map()
  const refs = io
    .run('git', ['for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/remotes/origin'])
    .split(/\r?\n/)
    .filter(Boolean)
  // Local refs come first, so they win over origin/.
  for (const ref of refs) {
    const branch = ref.replace(/^origin\//, '')
    const number = ticketFromBranch(branch)
    if (!number || branches.has(number)) continue
    // Read only when asked: one git process per branch made every command slow (verify took 10 s).
    let progress
    branches.set(number, {
      branch,
      get progress() {
        progress ??= tryRun(io, { command: 'git', args: ['show', `${ref}:${PROGRESS_FILE}`] })
        return progress
      },
    })
  }
  return branches
}

export function shown(arg) {
  return /[\s"']/.test(arg) ? JSON.stringify(arg) : arg
}

export function actor(args, io) {
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  return (command, commandArgs, options) => {
    if (!args.dryRun) return io.run(command, commandArgs, options)
    // --json prints only the result object.
    if (args.json) return ''
    io.log(`Would run: ${[command, ...commandArgs].map(shown).join(' ')}`)
    if (options?.input) io.log(options.input)
    return ''
  }
}

export function viewIssue(io, { number, fields, config }) {
  return ghJson(io, [
    'issue',
    'view',
    String(number),
    '--repo',
    config.github.repository,
    '--json',
    fields,
  ])
}

// GitHub answers 404 when an issue has no parent: any other failure is not "no parent".
const isNotFound = (error) => /\b404\b|Not Found/i.test(`${error.message} ${error.stderr ?? ''}`)

/**
 * The PRD of an issue: its GitHub parent, else the body's "PRD #N", else null. A read that fails
 * stays "no parent" unless `strict`: then only a 404 means that and any other failure throws.
 */
export function parentOf(io, { issue, config, strict = false }) {
  let fromApi = null
  try {
    fromApi = io
      .run('gh', [
        'api',
        `repos/${config.github.repository}/issues/${issue.number}/parent`,
        '--jq',
        '.number',
      ])
      ?.trim()
  } catch (error) {
    if (strict && !isNotFound(error)) throw error
  }
  if (fromApi) return Number(fromApi)
  const fromBody = (issue.body ?? '').match(/^PRD #(\d+)/m)
  return fromBody ? Number(fromBody[1]) : null
}
