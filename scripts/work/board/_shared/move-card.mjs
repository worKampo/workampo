import { boardFix } from '../../github/identity.mjs'
import { ghJson } from '../../github-cli/github-cli.mjs'

// Workflows close tickets with github.token, which cannot edit an organization board: the card
// moves with BOARD_TOKEN, a token of the board-only App, when the job has one (ADR-0069).
export function boardIo(io) {
  const token = io.env?.BOARD_TOKEN
  if (!token) return io
  const env = { ...io.env, GH_TOKEN: token }
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  return { ...io, run: (command, args, options) => io.run(command, args, { ...options, env }) }
}

// True when the card moved; false when the board could not be updated (a warning says how to fix it).
// A column that is not an option of Status warns, or is a refusal when `strict` (pnpm work board move).
export function moveCard(io, { issueUrl, column, args, config, strict = false }) {
  if (args.dryRun) {
    io.log(`Would move the board card to ${column}.`)
    return false
  }
  const project = config.github.board.match(/\/projects\/(\d+)/)[1]
  const owner = ['--owner', config.github.organization, '--format', 'json']
  const board = boardIo(io)
  const notUpdated = () => {
    io.warn(
      `Board not updated (${boardFix(io.env)}). Set the card to ${column} by hand: ${config.github.board}`,
    )
    return false
  }
  let projectId
  let status
  try {
    projectId = ghJson(board, ['project', 'view', project, ...owner]).id
    status = ghJson(board, ['project', 'field-list', project, ...owner]).fields.find(
      (field) => field.name === 'Status',
    )
    if (!status) return notUpdated()
  } catch {
    return notUpdated()
  }
  const option = status.options.find((o) => o.name === column)
  if (!option) {
    const columns = status.options.map((o) => o.name).join(', ')
    if (strict) throw new Error(`Refused:\n- "${column}" is not a column of the board: ${columns}`)
    io.warn(`Board not updated: "${column}" is not a column of the board (${columns}).`)
    return false
  }
  try {
    // item-add returns the existing item when the issue is already on the board.
    const item = ghJson(board, ['project', 'item-add', project, ...owner, '--url', issueUrl])
    board.run('gh', [
      'project',
      'item-edit',
      '--id',
      item.id,
      '--project-id',
      projectId,
      '--field-id',
      status.id,
      '--single-select-option-id',
      option.id,
    ])
    io.log(`Board card moved to ${column}.`)
    return true
  } catch {
    return notUpdated()
  }
}
