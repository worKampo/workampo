// The reads of the order (ADR-0091) besides the sub-issues: written once for start and next.
const repo = (config) => config.github.repository

/** The numbers of the open issues that block an issue. */
export function readOpenBlockers(io, { config, number }) {
  return io
    .run('gh', [
      'api',
      '--paginate',
      `repos/${repo(config)}/issues/${number}/dependencies/blocked_by`,
      '--jq',
      '.[] | select(.state == "open") | .number',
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

/** The open PRDs: [{ number, title, milestone: { title } | null }]. */
export function readOpenPrds(io, { config }) {
  const out = io.run('gh', [
    'issue',
    'list',
    '--repo',
    repo(config),
    '--label',
    'type:prd',
    '--state',
    'open',
    '--limit',
    '200',
    '--json',
    'number,title,milestone',
  ])
  return JSON.parse(out || '[]')
}
