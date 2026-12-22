// Two lanes of tickets (ADR-0094): a PRD is technical or product, and a ticket is in its PRD's lane.
// The ticket folders are slots (ADR-0093): a folder belongs to no lane, it holds whatever ticket is on it.
import { TICKET_FOLDERS, workspaceFolders } from '../../workspace/workspace.mjs'
import { parentOf, ticketFromBranch, tryRun, viewIssue } from '../github-cli/github-cli.mjs'
import { samePath } from '../ticket-folder/ticket-folder.mjs'

/** The lanes, in the order they are shown. */
export const LANES = ['technical', 'product']

const TECHNICAL_LABEL = 'lane:technical'

/** A PRD with the label `lane:technical` is technical; any other PRD, or none, is product. */
export function laneOfPrd(prd) {
  const labels = prd?.labels ?? []
  return labels.some((label) => (label?.name ?? label) === TECHNICAL_LABEL)
    ? 'technical'
    : 'product'
}

/**
 * The lane of a PRD number: from `openPrds` (the open PRDs already read, each with its labels), else
 * from its own labels (a PRD just closed); no PRD is the product lane. A failed read throws: each
 * caller decides whether that refuses or warns.
 */
export function readPrdLane(io, { config, prd, openPrds }) {
  if (!prd) return 'product'
  const known = openPrds.find((p) => p.number === prd)
  if (known) return laneOfPrd(known)
  const labels = io.run('gh', [
    'api',
    `repos/${config.github.repository}/issues/${prd}`,
    '--jq',
    '[.labels[].name]',
  ])
  return laneOfPrd({ labels: JSON.parse(labels || '[]') })
}

// The branch a folder is on: null when it is missing, no repo or on a detached HEAD.
function currentBranch(io, dir) {
  if (!io.exists(dir)) return null
  const out = tryRun(io, { command: 'git', args: ['-C', dir, 'branch', '--show-current'] })
  return out?.trim() || null
}

const reason = (error) => `${error.message ?? error}`.split(/\r?\n/)[0]

// The ticket a branch holds while its issue is open, and that ticket's PRD. Fails closed: a folder
// whose ticket or PRD cannot be read is neither free nor in a lane, so start and resume stop there.
function occupant(io, { config, name, dir, branch }) {
  const number = ticketFromBranch(branch)
  if (!number) return { ticket: null, prd: null }
  let issue
  try {
    issue = viewIssue(io, { number, fields: 'number,state,body', config })
  } catch (error) {
    throw new Error(
      `The ticket folder ${name} (${dir}) is on ${branch}, but #${number} cannot be read (${reason(error)}): switch that folder to another branch, or fix the read.`,
      { cause: error },
    )
  }
  if (issue.state !== 'OPEN') return { ticket: null, prd: null }
  let prd
  try {
    // Strict: only a 404 means "no parent"; any other failure would put the ticket in the product lane.
    prd = parentOf(io, { issue, config, strict: true })
  } catch (error) {
    throw new Error(
      `The PRD of #${number}, in the ticket folder ${name} (${dir}), cannot be read (${reason(error)}): its lane is unknown; fix the read and run the command again.`,
      { cause: error },
    )
  }
  return { ticket: number, prd }
}

/**
 * The ticket folders in order: [{ name, dir, branch, ticket, prd }]. A folder is occupied (ticket is
 * its number, prd its PRD or null) when it is on a ticket branch whose issue is open; else ticket is
 * null: missing (branch null), on no ticket branch, or its ticket is closed. A ticket branch whose
 * issue or PRD cannot be read (only a 404 of the parent means "no PRD") is an error naming the folder.
 */
export function readFolders(io, { config }) {
  const dirs = workspaceFolders({ config, io })
  return TICKET_FOLDERS.filter((name) => dirs[name] !== undefined).map((name) => {
    const dir = dirs[name]
    const branch = currentBranch(io, dir)
    return { name, dir, branch, ...occupant(io, { config, name, dir, branch }) }
  })
}

/**
 * The folder for a ticket's branch: the one already on it; else `from` (the folder the command runs
 * from) when it is a free ticket folder; else the first free one. None free: an error naming each
 * folder and the ticket that holds it.
 */
export function chooseFolder(folders, { branch, from }) {
  const on = folders.find((folder) => folder.branch === branch)
  if (on) return on
  const free = folders.filter((folder) => folder.ticket === null)
  const here = from ? free.find((folder) => samePath(folder.dir, from)) : undefined
  if (here ?? free[0]) return here ?? free[0]
  const held = folders.map((folder) => `${folder.name} holds #${folder.ticket}`).join(', ')
  throw new Error(
    `No ticket folder is free (${held}): finish one of those tickets first (docs/procedures/work.md#the-ticket-folder).`,
  )
}
