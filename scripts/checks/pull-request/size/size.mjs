// `size:` on the issue; critical paths in two levels (docs/procedures/critical-paths.md): level 1
// needs size:L, level 2 takes any size and asks for the reviewer's security pass. A critical file
// whose merge-base and head contents differ only in comments, blank lines or spacing does not count.
// In the no-customers mode (work.noCustomers true in project.yaml at the merge base and at the head)
// level 1 passes under any size with a warning (security pass, the person merges) and the tagged
// entries count at level 2.
import { parse } from 'yaml'
import {
  CRITICAL_PATHS_FILE,
  criticalFiles,
  parseCriticalPaths,
} from '../../../lib/critical-paths/critical-paths.mjs'

export const name = 'Size'

// The level 1 message: an error below size:L, or in the mode a warning.
function level1Result({ ticket, size, files, noCustomers }) {
  if (!files.length) return {}
  if (noCustomers)
    return {
      warnings: [
        `the diff touches level 1 critical paths, so the reviewer's security pass is needed and the person merges: ${files.join(', ')}`,
      ],
    }
  if (size === 'size:L') return {}
  return {
    errors: [
      `the diff touches level 1 critical paths, so issue #${ticket} needs size:L, not ${size}: ${files.join(', ')}`,
    ],
  }
}

function sizeResult({ ticket, issueLabels, critical, noCustomers }) {
  const size = issueLabels.find((label) => label.startsWith('size:'))
  if (!size) return { errors: [`issue #${ticket} has no size: label`] }
  const level1 = level1Result({ ticket, size, files: critical.level1, noCustomers })
  const level2 = critical.level2.length
    ? [
        `the diff touches level 2 critical paths, so the reviewer's security pass is needed: ${critical.level2.join(', ')}`,
      ]
    : []
  return { errors: level1.errors ?? [], warnings: [...(level1.warnings ?? []), ...level2] }
}

function modeOn(text) {
  try {
    return parse(text ?? '')?.work?.noCustomers === true
  } catch {
    return false
  }
}

// The mode applies only when project.yaml has it on at the merge base and at the head, so a PR
// cannot turn it on for itself and the PR that turns it off is judged without it. A side that is
// missing, does not parse or cannot be read is off.
function noCustomersMode(ctx) {
  try {
    const { before, after } = ctx.contentOf('project.yaml')
    return modeOn(before) && modeOn(after)
  } catch {
    return false
  }
}

export function check(ctx) {
  const issue = ctx.isRenovate() ? null : ctx.issue()
  if (!issue) return { errors: [] }
  const noCustomers = noCustomersMode(ctx)
  return sizeResult({
    ticket: ctx.ticket,
    issueLabels: issue.labels,
    noCustomers,
    critical: criticalFiles({
      files: ctx.changedFiles(),
      paths: parseCriticalPaths(ctx.showFile(CRITICAL_PATHS_FILE)),
      contentOf: (file) => ctx.contentOf(file),
      noCustomers,
      filesAtBase: (folder) => ctx.filesAtBase(folder),
    }),
  })
}
