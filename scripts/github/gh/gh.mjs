// What the workflows (deploy, observation window) read and write on GitHub with the `gh` of the job:
// its token comes in the environment and never goes in arguments. On this machine, client.mjs.

/** Only their comments are read: anyone can comment on the public repo, and only the type of a user
 * tells the App from someone who registered its bare name. */
export const trustedAuthors = ({ github }) => [
  { login: github.account, type: 'User' },
  { login: `${github.agentsApp.name}[bot]`, type: 'Bot' },
]

const lines = (text) => text.split(/\r?\n/).filter(Boolean)

/** `gh ... --json comments` hides the type of the author; REST gives it. */
export function readComments(io, { repository, number }) {
  const path = `repos/${repository}/issues/${number}/comments`
  return lines(io.run('gh', ['api', path, '--paginate', '--jq', '.[]'])).map((l) => JSON.parse(l))
}

/** The open PR of a branch of the ticket in the repository itself, or null. A failed read throws,
 * so nothing is closed on a guess. */
export function readOpenPr(io, { repository, number }) {
  const path = `repos/${repository}/pulls?state=open&per_page=100`
  const jq = '.[] | {url: .html_url, ref: .head.ref, repo: .head.repo.full_name}'
  const isOfTicket = ({ repo, ref }) =>
    repo?.toLowerCase() === repository.toLowerCase() &&
    ref.match(/^(?:feature|bugfix|hotfix)\/(\d+)-/)?.[1] === String(number)
  const open = lines(io.run('gh', ['api', path, '--paginate', '--jq', jq])).map((l) =>
    JSON.parse(l),
  )
  return open.find(isOfTicket) ?? null
}

/**
 * Moves the card of an issue to Done; when it cannot, it only warns. The job's own token cannot
 * edit the board of an organization: BOARD_TOKEN, of the board-only App, does (ADR-0069).
 */
export function moveToDone(io, { issueUrl, config }) {
  const { BOARD_TOKEN: token, ...env } = io.env ?? {}
  const options = token && { env: { ...env, GH_TOKEN: token } }
  const project = config.github.board.match(/\/projects\/(\d+)/)[1]
  const gh = (command, ...args) => io.run('gh', ['project', command, ...args], options)
  const owner = ['--owner', config.github.organization, '--format', 'json']
  const read = (command, ...args) => JSON.parse(gh(command, project, ...owner, ...args))
  try {
    const { id } = read('view')
    const status = read('field-list').fields.find((field) => field.name === 'Status')
    const done = status.options.find((option) => option.name === 'Done')
    // item-add gives the item there is when the issue is already on the board.
    const item = read('item-add', '--url', issueUrl)
    const where = ['--id', item.id, '--project-id', id, '--field-id', status.id]
    gh('item-edit', ...where, '--single-select-option-id', done.id)
    io.log('Board card moved to Done.')
  } catch {
    io.warn(`Board not updated. Set the card to Done by hand: ${config.github.board}`)
  }
}
