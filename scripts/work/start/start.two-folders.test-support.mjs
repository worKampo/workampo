import { resolve } from 'node:path'
import { MAIN, slashes, ticketFolderFiles, workspaceGit } from '../_shared/work-test-support.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { prd, startIo } from './start.test-support.mjs'

// Ticket 450: two ticket folders. The second one is `ticket2`, beside the first.
export const CONFIG2 = { ...CONFIG, workspace: { ...CONFIG.workspace, ticket2: '../second-wip' } }
export const TICKET2_DIR = resolve(MAIN, '../second-wip')
export const TICKET2 = slashes(TICKET2_DIR)
export const SETTINGS = '{ "enabledPlugins": { "a@b": false } }\n'
export const technicalPrd = (number, milestone = 'MVP') => ({
  ...prd(number, milestone),
  labels: [{ name: 'lane:technical' }],
})

const gitOf = ({ dir, name }, folder) => {
  const main = slashes(MAIN)
  const missing = new Error(`fatal: cannot change to '${dir}'`)
  return {
    [`git -C ${dir}`]: '',
    [`git -C ${dir} rev-parse --path-format=absolute --git-common-dir`]: folder
      ? `${main}/.git\n${main}/.git/worktrees/${name}\n`
      : missing,
    [`git -C ${dir} branch --show-current`]: folder ? `${folder.branch}\n` : missing,
    [`git -C ${dir} status --porcelain`]: folder ? (folder.dirty ?? '') : missing,
  }
}

/**
 * The git answers, files and issue reads of the two ticket folders (null: the folder is missing,
 * else { branch, dirty }). from: the folder the command runs from (`git rev-parse --show-toplevel`).
 * occupants: { <number>: { state: 'OPEN' | 'CLOSED', prd } }, the tickets of the folders' branches.
 * settings: the main folder's .claude/settings.local.json, or null when it has none.
 */
export function foldersOf({
  ticket = null,
  ticket2 = null,
  from = MAIN,
  occupants = {},
  settings = null,
} = {}) {
  const R2 = CONFIG.github.repository
  const responses = {
    ...workspaceGit({ ticket }),
    ...gitOf({ dir: slashes(TICKET2_DIR), name: 'second-wip' }, ticket2),
    'git rev-parse --show-toplevel': `${slashes(from)}\n`,
  }
  for (const [number, { state, prd: parent }] of Object.entries(occupants)) {
    responses[`gh issue view ${number}`] = {
      number: Number(number),
      title: `Ticket ${number}`,
      state,
      labels: [{ name: 'size:M' }],
      body: parent ? `PRD #${parent}` : '',
    }
    responses[`gh api repos/${R2}/issues/${number}/parent`] = parent
      ? `${parent}\n`
      : new Error('HTTP 404')
  }
  const files = {
    ...(ticket ? ticketFolderFiles() : {}),
    ...(ticket2
      ? {
          [TICKET2]: '',
          [`${TICKET2}/.git`]: 'gitdir: ../repo-main/.git/worktrees/second-wip\n',
        }
      : {}),
    ...(settings === null ? {} : { [`${slashes(MAIN)}/.claude/settings.local.json`]: settings }),
  }
  return { responses, files }
}

// startIo with the two ticket folders; `overrides` as in startIo.
export function twoFoldersIo(overrides = {}, folders = {}) {
  const { responses, files } = foldersOf(folders)
  return startIo({ ...responses, ...overrides }, { files })
}
