// `pnpm work progress` with no PR number (note 618): the close of a layer before the PR. It runs the
// checks that only `pnpm work pr` ran before (knip, the JS budget), shows the PR's title from
// .work/pr-<n>.md with its length, warns when the file, its title or its summary is missing, so
// `pnpm work pr` never fails on them, and prints the PR size. A failed check fails it, at the end.
// N#580: it merges master first, with a clean tree, so the reviewers of Verify see what will merge,
// and installs what master brought before the checks. --dry-run fetches, merges and checks nothing.
import { showSize } from '../../coderabbit/size/size.mjs'
import { mergeMaster } from '../../github/merge-master.mjs'
import { actor, ticketFromBranch } from '../../github-cli/github-cli.mjs'
import { readPrFile } from '../../pr/pr-temporaries/pr-temporaries.mjs'
import { prFileOf, prTitle, TITLE_MAX } from '../../pr/pr-text/pr-text.mjs'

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

// What failed late, on a rerun of the whole `pnpm check` (T#74): run at the close of every layer.
// The budget is the web build's own step (apps/web), cached by turbo while nothing changed.
export const LAYER_CHECKS = [
  { name: 'unused code', command: 'node', args: ['scripts/checks/knip.mjs'] },
  {
    name: 'JS budget',
    command: 'pnpm',
    args: ['exec', 'turbo', 'run', 'build', '--filter=@workampo/web'],
  },
]

export function layerProgress(io, { args = {}, config }) {
  const act = actor(args, io)
  const branch = io.run('git', ['branch', '--show-current']).trim()
  const number = ticketFromBranch(branch)
  if (!number) throw new Error(`"${branch}" is not a ticket branch: pnpm work resume <n> first.`)
  if (io.run('git', ['status', '--porcelain']).trim())
    io.warn('Uncommitted changes: master was not merged. Commit them and run it again.')
  else if (mergeMaster(io, { act, config, isFetched: false }))
    act('pnpm', ['install', '--config.confirm-modules-purge=false'])
  const failed = []
  for (const { name, command, args: checkArgs } of LAYER_CHECKS)
    try {
      act(command, checkArgs)
      if (!args.dryRun) io.log(`✓ ${name}`)
    } catch (error) {
      failed.push(`✗ ${name}: ${error.message}`)
    }
  const { lines, warnings } = prFileReport(readPrFile(io, number), number)
  for (const line of lines) io.log(line)
  for (const warning of warnings) io.warn(warning)
  showSize(io)
  if (failed.length) throw new Error(failed.join('\n'))
}
