// The cards of the board in their order, and the position of a card (updateProjectV2ItemPosition).
import { boardIo } from './move-card.mjs'

const QUERY =
  'query($owner: String!, $number: Int!, $cursor: String) { organization(login: $owner) { projectV2(number: $number) { id items(first: 100, after: $cursor) { pageInfo { hasNextPage endCursor } nodes { id content { ... on Issue { number repository { nameWithOwner } } } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }'
const MUTATION =
  'mutation($project: ID!, $item: ID!, $after: ID) { updateProjectV2ItemPosition(input: {projectId: $project, itemId: $item, afterId: $after}) { clientMutationId } }'

/**
 * Every issue card of the repository, in the board's order (GitHub lists items by position):
 * { projectId, cards: [{ id, number, column }] } with column '' for a card with no Status.
 * Throws when the board cannot be read.
 */
export function readBoardCards(io, { config }) {
  const board = boardIo(io)
  const owner = config.github.organization
  const number = Number(config.github.board.match(/\/projects\/(\d+)/)[1])
  const cards = []
  let projectId
  let cursor
  do {
    const out = board.run('gh', [
      'api',
      'graphql',
      '-f',
      `query=${QUERY}`,
      '-f',
      `owner=${owner}`,
      '-F',
      `number=${number}`,
      ...(cursor ? ['-f', `cursor=${cursor}`] : []),
    ])
    const project = JSON.parse(out).data.organization.projectV2
    projectId = project.id
    for (const node of project.items.nodes) {
      const issue = node.content
      if (issue?.number && issue.repository?.nameWithOwner === config.github.repository)
        cards.push({ id: node.id, number: issue.number, column: node.fieldValueByName?.name ?? '' })
    }
    const { hasNextPage, endCursor } = project.items.pageInfo
    cursor = hasNextPage ? endCursor : undefined
  } while (cursor)
  return { projectId, cards }
}

/**
 * Puts a card right after another one, or first when `afterId` is null. A write: `act` is the
 * runner of the writes (the dry run's prints instead), and it goes through `-X POST` like the
 * other API writes.
 */
export function positionCard(act, { projectId, itemId, afterId }) {
  act('gh', [
    'api',
    '-X',
    'POST',
    'graphql',
    '-f',
    `query=${MUTATION}`,
    '-f',
    `project=${projectId}`,
    '-f',
    `item=${itemId}`,
    ...(afterId ? ['-f', `after=${afterId}`] : []),
  ])
}
