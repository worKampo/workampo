// Docs of the reading lines of start and resume (ticket 268). Line numbers, for the size M with area:companies:
// cycle.md Flow by size 5-8 (the ### belongs to it), Steps 3-4, Mandatory stops 9-10, Loops 11-12, PR review 13-14.
const lines = (...text) => `${text.join('\n')}\n`
export const READING_FILES = {
  'docs/process/cycle.md': lines(
    '# Cycle',
    '',
    '## Steps',
    'step text',
    '## Flow by size',
    'flow text',
    '### Detail',
    'more',
    '## Mandatory stops',
    'stops',
    '## Loops',
    'loops',
    '## PR review',
    'review',
  ),
  'docs/procedures/work.md': lines('# Work', '## Verify', 'v', '## Review', 'r', 'r2'),
  'docs/learnings.md': lines(
    '# Learnings',
    '## General',
    'g',
    '## access',
    'a',
    '## companies',
    'c',
  ),
  'docs/agents/orchestrator.md': lines(
    '# Orchestrator',
    '## When to launch a subagent',
    'x',
    '## Waves',
    'w',
    '## Brief',
    'b',
  ),
}
export const READING_ALL_SIZES = [
  'docs/process/cycle.md:3-4 Steps',
  'docs/process/cycle.md:9-10 Mandatory stops',
  'docs/learnings.md:2-3 General',
]
// Only once the PR is open (resume of a ticket with its PR).
export const READING_AT_PR = [
  'docs/process/cycle.md:13-14 PR review',
  'docs/procedures/work.md:4-6 Review',
]
export const READING_M_EXTRA = [
  'docs/process/cycle.md:11-12 Loops',
  'docs/agents/orchestrator.md:2-3 When to launch a subagent',
  'docs/agents/orchestrator.md:4-5 Waves',
  'docs/agents/orchestrator.md:6-7 Brief',
]
export const READING_COMPANIES = 'docs/learnings.md:6-7 companies'
