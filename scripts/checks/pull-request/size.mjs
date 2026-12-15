// `size:` on the issue; critical paths in two levels (docs/procedures/critical-paths.md): level 1
// needs size:L, level 2 takes any size and asks for the reviewer's security pass. A critical file
// whose merge-base and head contents differ only in comments, blank lines or spacing does not count.
import {
  CRITICAL_PATHS_FILE,
  criticalFiles,
  parseCriticalPaths,
} from '../../lib/critical-paths.mjs'

export const name = 'Size'

function sizeResult({ ticket, issueLabels, critical }) {
  const size = issueLabels.find((label) => label.startsWith('size:'))
  if (!size) return { errors: [`issue #${ticket} has no size: label`] }
  const errors =
    critical.level1.length && size !== 'size:L'
      ? [
          `the diff touches level 1 critical paths, so issue #${ticket} needs size:L, not ${size}: ${critical.level1.join(', ')}`,
        ]
      : []
  const warnings = critical.level2.length
    ? [
        `the diff touches level 2 critical paths, so the reviewer's security pass is needed: ${critical.level2.join(', ')}`,
      ]
    : []
  return { errors, warnings }
}

export function check(ctx) {
  const issue = ctx.isRenovate() ? null : ctx.issue()
  if (!issue) return { errors: [] }
  return sizeResult({
    ticket: ctx.ticket,
    issueLabels: issue.labels,
    critical: criticalFiles({
      files: ctx.changedFiles(),
      paths: parseCriticalPaths(ctx.showFile(CRITICAL_PATHS_FILE)),
      contentOf: (file) => ctx.contentOf(file),
    }),
  })
}
