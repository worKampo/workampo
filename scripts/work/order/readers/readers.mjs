// The reads of the order (ADR-0094) besides the sub-issues: written once for start and next.
const repo = (config) => config.github.repository

/** A jq filter that keeps the issues of the configured repository: a number alone is not an identity across repositories. */
export const inRepository = (config) =>
  `select((.repository_url // "") | ascii_downcase | endswith("/repos/${repo(config).toLowerCase()}"))`

/** The numbers of the open issues that block an issue. */
export function readOpenBlockers(io, { config, number }) {
  return io
    .run('gh', [
      'api',
      '--paginate',
      `repos/${repo(config)}/issues/${number}/dependencies/blocked_by`,
      '--jq',
      `.[] | select(.state == "open") | ${inRepository(config)} | .number`,
    ])
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map(Number)
}

/** The title of a PRD's milestone, '' when it has none. */
export function readMilestone(io, { config, prd }) {
  return io
    .run('gh', ['api', `repos/${repo(config)}/issues/${prd}`, '--jq', '.milestone.title'])
    .trim()
}

/**
 * The open PRDs: [{ number, title, milestone: { title } | null, labels: string[] }]. Every page is read, so a long
 * list is never cut silently; the issues endpoint also lists pull requests, which are dropped.
 */
export function readOpenPrds(io, { config }) {
  const out = io.run('gh', [
    'api',
    '--paginate',
    `repos/${repo(config)}/issues?labels=type:prd&state=open&per_page=100`,
    '--jq',
    '.[]',
  ])
  return out
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
    .filter((issue) => !issue.pull_request)
    .map(({ number, title, milestone, labels }) => ({
      number,
      title,
      milestone: milestone ? { title: milestone.title } : null,
      labels: (labels ?? []).map((l) => (typeof l === 'string' ? l : l.name)),
    }))
}
