// `pnpm go`: does tickets one after another, with a new agent each (AGENTS.md, «How work flows»).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { stopAgentServer } from '../dev/dev.mjs'
import { mainFolder, workspaceFolder } from '../workspace/workspace.mjs'
import { killTree, runAgent } from './agent/agent.mjs'
import { createConsole } from './console/console.mjs'
import { ticketFolder } from './folder/folder.mjs'
import { parseComment, withMark } from './go.diary.mjs'
import { createGitHub } from './go.github.mjs'
import { takeQueue } from './go.place.mjs'
import * as queue from './go.queue.mjs'
import { summarize } from './go.summary.mjs'
import { shortError } from './ticket/ticket.errors.mjs'
import { doTicket } from './ticket/ticket.mjs'

const view = createConsole()
const { log } = view
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// Merged, and closed by the deploy before it was ended here.
const isUnended = async (state, gh) =>
  state.status !== 'hecho' && Boolean(state.merged || (state.pr && (await gh.pr(state.pr)).merged))

/**
 * What `pnpm go` did before in this request, as each ticket's comment tells it: { tickets, past,
 * unended, left }. `tickets` are all of them, `unended` the numbers of those merged that the deploy
 * closed before they were ended here, and `left` those and the open ones.
 */
export async function pastResults({ request, gh }) {
  const tickets = await gh.tickets(request)
  const closed = tickets.filter((t) => t.state === 'closed')
  const read = closed.map(async ({ number, title }) => {
    const { own } = await gh.talk(number)
    if (!own) return []
    const { state, entries } = parseComment(own.body)
    const decisions = withMark(entries, '◆')
    const { interventions } = state
    const result = { number, title, outcome: 'done', interventions, decisions }
    return [{ isUnended: await isUnended(state, gh), result }]
  })
  const all = (await Promise.all(read)).flat()
  const unended = all.filter((t) => t.isUnended).map((t) => t.result.number)
  const isLeft = (t) => t.state === 'open' || unended.includes(t.number)
  return {
    tickets,
    past: all.filter((t) => !t.isUnended).map((t) => t.result),
    unended,
    left: tickets.filter(isLeft).map((t) => t.number),
  }
}

async function doTickets({ request, gh, start, end, unended = [], onChange = () => {} }) {
  const { results } = end
  const skipped = new Map()
  for (;;) {
    const done = results.filter((r) => r.outcome === 'done').map((r) => r.number)
    const isLeft = (number) => !done.includes(number)
    // GitHub may take a moment to say that the one just closed is closed.
    const tickets = (await gh.tickets(request))
      .filter((t) => isLeft(t.number))
      .map((t) => ({
        ...{ ...t, blockedBy: t.blockedBy.filter(isLeft) },
        isUnended: unended.includes(t.number),
      }))
    const { next, skips, waiting } = queue.nextTicket(tickets, skipped)
    Object.assign(end, { skips, waiting })
    if (!next) return end
    const place = {
      at: results.length + 1,
      all: results.length + queue.countPlanned(tickets, skipped),
    }
    const decisions = results.flatMap((r) => r.decisions)
    end.current = next.number
    const result = await start({ ticket: next, decisions, place })
    end.current = null
    results.push({ number: next.number, title: next.title, ...result })
    if (result.rest) {
      const split = { ticket: next.number, rest: result.rest }
      request = queue.insertAfter(request, split)
      const isKnown = tickets.some((t) => t.number === result.rest)
      if (!isKnown) end.waiting = queue.addRest(waiting, split)
      onChange(request)
    }
    if (result.outcome === 'broken') return { ...end, isBroken: true }
    if (result.outcome === 'skipped') skipped.set(next.number, result.why)
  }
}

/**
 * Does the tickets of a request until none can be done: { results, skips, waiting, current, isBroken,
 * failure }. `failure` is what cut it, so that what was done until then is told all the same:
 * `current` is the ticket it cut, if it was in one, and `waiting` those that were left to do.
 */
export async function runQueue({ past = [], ...queued }) {
  // Filled in as it goes: a failure loses neither what was done nor why the rest was skipped.
  const end = { results: [...past], skips: [], waiting: [], current: null, isBroken: false }
  return doTickets({ ...queued, end }).catch((error) => ({ ...end, failure: shortError(error) }))
}

function chooseRequest({ argv, path }) {
  const { request, isNew } = queue.parseArgs(argv)
  const saved = queue.readQueue(existsSync(path) ? readFileSync(path, 'utf8') : '')
  if (!request && !saved) throw new Error(`No hay ninguna cola a medias.\n${queue.USAGE}`)
  if (saved && request && !isNew && queue.nameOf(saved) !== queue.nameOf(request))
    throw new Error(
      `Hay una cola a medias: ${queue.nameOf(saved)}.\nPara seguirla: pnpm go\nPara cambiarla: pnpm go --new ${argv.join(' ')}`,
    )
  return request ?? saved
}

/**
 * Of a cut run, only what is surely over: the folder of a closed ticket that has nothing left. One
 * of another queue that is still to be ended keeps its own, which says what to try, and is told.
 */
export async function tidy({ gh, folder, view, unended }) {
  const names = folder.leftovers()
  const numbers = names.filter((name) => /^\d+$/.test(name))
  const ended = numbers.filter((number) => !unended.includes(Number(number)))
  for (const number of ended) {
    if (!(await gh.isClosed(number))) continue
    const { own } = await gh.talk(number)
    if (own && (await isUnended(parseComment(own.body).state, gh)))
      view.entry(`! #${number} se fusionó y quedó sin terminar. Tras esta cola: pnpm go ${number}`)
    else folder.clean(number)
  }
  const others = names.length - numbers.length
  if (others) view.entry(`! En .work hay ${others} cosas que no son de un ticket: no las toco`)
}

async function main() {
  // After any end, also Ctrl+C or a failure: the cursor was hidden.
  process.on('exit', view.close)
  const io = {
    run: (command, args) => execFileSync(command, args, { encoding: 'utf8' }),
    exists: existsSync,
    readFile: (path) => readFileSync(path, 'utf8'),
  }
  const main = mainFolder(io)
  const config = parse(io.readFile(join(main, 'project.yaml')))
  const dir = workspaceFolder('ticket', { config, io })
  const path = takeQueue({ main, dir })
  const request = chooseRequest({ argv: process.argv.slice(2), path })
  const save = (asked) => writeFileSync(path, queue.writeQueue(asked))
  save(request)
  const startedAt = Date.now()
  view.header(`${config.brand} · flujo`)

  const gh = createGitHub(config.github)
  const url = `https://github.com/${config.github.repository}.git`
  const folder = ticketFolder({ dir, main, url })
  folder.checkAuthor(config.github.commitEmail)
  let agentPid
  const onStart = (pid) => {
    agentPid = pid
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'])
    process.on(signal, () => {
      view.phase(null)
      if (agentPid) killTree(agentPid)
      stopAgentServer(dir)
      view.gap()
      log('Parado. Para seguir donde estaba: pnpm go')
      process.exit(130)
    })
  const agent = (prompt) =>
    runAgent({ prompt, line: config.go.agent, cwd: dir, onStart, view }).finally(() => {
      agentPid = null
    })
  const before = await pastResults({ request, gh })
  const { past, unended } = before
  queue.showStart(view, { request, ...before })
  const [last] = await gh.deploys()
  if (last?.conclusion === 'failure') view.entry('! El último despliegue a staging falló')
  await tidy({ gh, folder, view, unended })
  stopAgentServer(dir)
  const { account, findings } = config.github
  const person = { account, findings, staging: config.environments.stg.url }
  const context = { gh, folder, person, runAgent: agent, view, sleep, now: () => new Date() }
  const start = (what) => doTicket({ ...context, ...what }).finally(() => stopAgentServer(dir))
  const end = await runQueue({ request, gh, start, past, unended, onChange: save })
  summarize(view, { end, ms: Date.now() - startedAt })
  if (end.failure) process.exitCode = 1
  else if (end.results.every((r) => r.outcome === 'done')) rmSync(path)
}

if (import.meta.main)
  await main().catch((error) => {
    log(shortError(error))
    process.exitCode = 1
  })
