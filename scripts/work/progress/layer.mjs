// `pnpm work progress` with no PR number (note 618): the close of a layer before the PR. It shows the
// PR's title from .work/pr-<n>.md with its length, warns when the file, its title or its summary is
// missing, so `pnpm work pr` never fails on them, and prints the PR size.
import { showSize } from '../coderabbit/size.mjs'
import { ticketFromBranch } from '../github-cli.mjs'
import { readPrFile } from '../pr/pr-temporaries.mjs'
import { prFileOf, prTitle, TITLE_MAX } from '../pr/pr-text.mjs'

/** What `.work/pr-<n>.md` gives `pnpm work pr`: the lines to show and the warnings. */
export function prFileReport(file, number) {
  const path = prFileOf(number)
  if (!file)
    return {
      lines: [],
      warnings: [
        `No ${path}: write the PR's title on its first line and the summary under it while you work; pnpm work pr reads them.`,
      ],
    }
  const warnings = []
  const lines = file.title ? [`PR title (${file.title.length}/${TITLE_MAX}): ${file.title}`] : []
  try {
    prTitle(file.title)
  } catch (error) {
    warnings.push(`${path}: ${error.message}`)
  }
  if (!file.summary) warnings.push(`${path}: the summary under the title is empty.`)
  return { lines, warnings }
}

export function layerProgress(io) {
  const branch = io.run('git', ['branch', '--show-current']).trim()
  const number = ticketFromBranch(branch)
  if (!number) throw new Error(`"${branch}" is not a ticket branch: pnpm work resume <n> first.`)
  const { lines, warnings } = prFileReport(readPrFile(io, number), number)
  for (const line of lines) io.log(line)
  for (const warning of warnings) io.warn(warning)
  showSize(io)
}
