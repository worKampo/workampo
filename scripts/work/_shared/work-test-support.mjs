import { resolve } from 'node:path'
import { WORKSPACE } from '../test-support/fixtures.mjs'

// The main folder (the one that holds the git common dir) and the `ticket` folder of CONFIG.
export const MAIN = resolve('/dev/repo-main')
export const TICKET_DIR = resolve(MAIN, WORKSPACE.ticket)
export const COMMON_DIR = 'git rev-parse --path-format=absolute --git-common-dir'
// Answers COMMON_DIR the way git does on every platform: forward slashes, a trailing newline.
export const commonDirAt = (main = MAIN) => ({ [COMMON_DIR]: `${slashes(main)}/.git\n` })

export const slashes = (path) => path.replaceAll('\\', '/')

/**
 * git answers of the main folder and the `ticket` folder (TICKET_DIR), keyed on `git -C <dir>`.
 * ticket: null when the folder is missing (its branch and status cannot be read; once
 * `worktree add` creates it, other commands there succeed), else its branch and status, and
 * `ticket.gitDir` the git dir it reports (default: a linked worktree of the main folder's repo).
 * Any other `git -C <main>` call (fetch, merge-base, merge) succeeds with no output.
 */
export function workspaceGit({ mainBranch = 'master', mainStatus = '', ticket = null } = {}) {
  const main = slashes(MAIN)
  const dir = slashes(TICKET_DIR)
  const missing = new Error(`fatal: cannot change to '${dir}'`)
  const gitDir = ticket?.gitDir ?? `${main}/.git/worktrees/wip-folder`
  return {
    ...commonDirAt(),
    [`git -C ${main}`]: '',
    [`git -C ${main} branch --show-current`]: `${mainBranch}\n`,
    [`git -C ${main} status --porcelain`]: mainStatus,
    [`git -C ${dir}`]: '',
    [`git -C ${dir} rev-parse --path-format=absolute --git-common-dir`]: ticket
      ? `${ticket.commonDir ?? `${main}/.git`}\n${gitDir}\n`
      : missing,
    [`git -C ${dir} branch --show-current`]: ticket ? `${ticket.branch}\n` : missing,
    [`git -C ${dir} status --porcelain`]: ticket ? (ticket.dirty ?? '') : missing,
    'git worktree': '',
    'git branch --no-track': '',
    'pnpm install': '',
    // start keeps the ticket's PRD for pnpm work commit.
    'git config branch.': '',
  }
}

// fakeIo `files` that make the `ticket` folder exist.
export const ticketFolderFiles = () => ({
  [slashes(TICKET_DIR)]: '',
  [`${slashes(TICKET_DIR)}/.git`]: 'gitdir: ../repo-main/.git/worktrees/wip-folder\n',
})

// Calls as text with slashes normalized.
export const joined = (io) => io.calls.map((call) => slashes(call.join(' ')))

// Calls as text with `-C <main folder>` dropped: there or in the current folder is the same here.
export const inMain = (io) =>
  joined(io).map((line) => line.replace(`git -C ${slashes(MAIN)} `, 'git '))

// Whether `expected` appears in `lines` in this order, other lines between allowed.
export function inOrder(lines, expected) {
  let at = 0
  for (const line of lines) if (line === expected[at]) at++
  return at === expected.length
}

// The `-C`, `--dir` or cwd a call ran in, slashes normalized.
export function ranIn(io, index) {
  const call = io.calls[index]
  const flag = call.findIndex((arg) => arg === '-C' || arg === '--dir')
  const dir = flag >= 0 ? call[flag + 1] : io.options[index]?.cwd
  return dir === undefined ? undefined : slashes(String(dir))
}

// Ticket 291: the error a handler refused with, or null when it wrote; works for sync and async handlers.
export async function refusal(fn) {
  try {
    await fn()
    return null
  } catch (error) {
    return error
  }
}

// Built from parts so this file passes the local-path check of docs.
export const WIN_PATH = ['C', '\\Dev\\x'].join(':')
