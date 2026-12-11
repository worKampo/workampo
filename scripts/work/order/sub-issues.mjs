import { inRepository } from './readers.mjs'

// The sub-issues of a PRD in their order (ADR-0091), written once for relations, start, next and issue.
// Only those of the configured repository: a sub-issue of another one may share a number with a local issue.
export function readSubIssues(io, { config, prd }) {
  const out = io
    .run('gh', [
      'api',
      '--paginate',
      `repos/${config.github.repository}/issues/${prd}/sub_issues`,
      '--jq',
      `.[] | ${inRepository(config)} | {number, id, state}`,
    ])
    .trim()
  return out ? out.split('\n').map((line) => JSON.parse(line)) : []
}
