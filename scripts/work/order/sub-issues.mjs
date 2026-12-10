// The sub-issues of a PRD in their order (ADR-0091), written once for relations, start, next and issue.
export function readSubIssues(io, { config, prd }) {
  const out = io
    .run('gh', [
      'api',
      '--paginate',
      `repos/${config.github.repository}/issues/${prd}/sub_issues`,
      '--jq',
      '.[] | {number, id, state}',
    ])
    .trim()
  return out ? out.split('\n').map((line) => JSON.parse(line)) : []
}
