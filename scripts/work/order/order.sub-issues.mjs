import { inRepository } from './readers/readers.mjs'

// The sub-issues of a PRD in their order (ADR-0094), written once for relations, start, next and issue.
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

/**
 * The same sub-issues with what `pnpm work order` prints: { number, state, title, size, pending,
 * blocked }, size the `size:` label's value or null, pending a note ("Pendiente de refinar"), blocked
 * the count of blockers GitHub gives (null when it gives none: ask for them).
 */
export function readSubIssueCards(io, { config, prd }) {
  const out = io
    .run('gh', [
      'api',
      '--paginate',
      `repos/${config.github.repository}/issues/${prd}/sub_issues`,
      '--jq',
      `.[] | ${inRepository(config)} | {number, state, title, size: ([.labels[].name | select(startswith("size:")) | ltrimstr("size:")] | first), pending: ((.body // "") | startswith("Pendiente de refinar")), blocked: .issue_dependencies_summary.blocked_by}`,
    ])
    .trim()
  return out ? out.split('\n').map((line) => JSON.parse(line)) : []
}
