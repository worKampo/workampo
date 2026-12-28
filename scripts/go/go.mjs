// `pnpm go`: does tickets one after another, with a new agent each (AGENTS.md, «How work flows»).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { stopAgentServer } from '../dev/dev.mjs'
import { mainFolder, workspaceFolder } from '../workspace/workspace.mjs'
import { isAlive, killTree, runAgent } from './agent/agent.mjs'
import { ticketFolder } from './folder/folder.mjs'
import { createConsole } from './go.console.mjs'
import { parseComment, withMark } from './go.diary.mjs'
import { createGitHub } from './go.github.mjs'
import * as queue from './go.queue.mjs'
import { summarize } from './go.summary.mjs'
import { shortError } from './ticket/ticket.errors.mjs'
import { doTicket } from './ticket/ticket.mjs'

const view = createConsole()
const { log } = view
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** What `pnpm go` did before in this request, as each ticket's comment tells it. */
export async function pastResults({ request, gh }) {
  const closed = (await gh.tickets(request)).filter((t) => t.state === 'closed')
  const past = closed.map(async ({ number }) => {
    const { own } = await gh.talk(number)
    if (!own) return []
    const { state, entries } = parseComment(own.body)
    const decisions = withMark(entries, '◆')
    return [{ number, outcome: 'done', interventions: state.interventions, decisions }]
  })
  return (await Promise.all(past)).flat()
}

async function doTickets({ request, gh, start, end, onChange = () => {} }) {
  const { results } = end
  const skipped = new Map()
  for (;;) {
    const done = results.filter((r) => r.outcome === 'done').map((r) => r.number)
    const isLeft = (number) => !done.includes(number)
    // GitHub may take a moment to say that the one just closed is closed.
    const tickets = (await gh.tickets(request))
      .filter((t) => isLeft(t.number))
      .map((t) => ({ ...t, blockedBy: t.blockedBy.filter(isLeft) }))
    const { next, skips } = queue.nextTicket(tickets, skipped)
    end.skips = skips
    if (!next) return end
    const place = {
      at: results.length + 1,
      all: results.length + queue.countPlanned(tickets, skipped),
    }
    const decisions = results.flatMap((r) => r.decisions)
    const result = await start({ ticket: next, decisions, place })
    results.push({ number: next.number, ...result })
    if (result.rest) {
      request = queue.insertAfter(request, { ticket: next.number, rest: result.rest })
      onChange(request)
    }
    if (result.outcome === 'broken') return { ...end, isBroken: true }
    if (result.outcome === 'skipped') skipped.set(next.number, result.why)
  }
}

/**
 * Does the tickets of a request until none can be done: { results, skips, isBroken, failure }.
 * `failure` is what cut it, so that what was done until then is told all the same.
 */
export async function runQueue({ past = [], ...queued }) {
  // Filled in as it goes: a failure loses neither what was done nor why the rest was skipped.
  const end = { results: [...past], skips: [], isBroken: false }
  return doTickets({ ...queued, end }).catch((error) => ({ ...end, failure: shortError(error) }))
}

// Two consoles never work at once. The mark of one that died is not alive, or not fresh.
function lock(path) {
  const held = existsSync(path) && JSON.parse(readFileSync(path, 'utf8'))
  if (held && Date.now() - held.at < 3 * 60_000 && isAlive(held.pid))
    throw new Error('Ya hay un ticket en marcha en otra consola.')
  const beat = () => writeFileSync(path, JSON.stringify({ pid: process.pid, at: Date.now() }))
  beat()
  setInterval(beat, 60_000).unref()
  process.on('exit', () => rmSync(path, { force: true }))
}

function chooseRequest({ argv, path }) {
  const { request, isNew } = queue.parseArgs(argv)
  const saved = queue.readQueue(existsSync(path) ? readFileSync(path, 'utf8') : '')
  if (!request && !saved) throw new Error(`No hay ninguna cola a medias.\n${queue.USAGE}`)
  if (saved && request && !isNew && queue.nameOf(saved) !== queue.nameOf(request))
    throw new Error(
      `Hay una cola a medias: ${queue.nameOf(saved)}.\nPara seguirla: pnpm go\nPara cambiarla: pnpm go --new ${argv.join(' ')}`,
    )
  return { request: request ?? saved, isResumed: Boolean(saved) && !isNew }
}

// Of a cut run, only what is surely over: the folder of a closed ticket.
async function tidy({ gh, folder }) {
  const names = folder.leftovers()
  const numbers = names.filter((name) => /^\d+$/.test(name))
  for (const number of numbers) if (await gh.isClosed(number)) folder.clean(number)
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
  const path = join(main, 'queue.md')
  lock(join(main, 'queue.lock'))
  const { request, isResumed } = chooseRequest({ argv: process.argv.slice(2), path })
  const save = (asked) => writeFileSync(path, queue.writeQueue(asked))
  save(request)
  const startedAt = Date.now()
  view.header(`${config.brand} · flujo`)
  log(`${isResumed ? 'Sigo con' : 'Empiezo'} ${queue.nameOf(request)}`)

  const dir = workspaceFolder('ticket', { config, io })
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
  const [last] = await gh.deploys()
  if (last?.conclusion === 'failure') view.entry('! El último despliegue a staging falló')

  await tidy({ gh, folder })
  stopAgentServer(dir)
  const context = { gh, folder, runAgent: agent, view, sleep, now: () => new Date() }
  const start = (what) => doTicket({ ...context, ...what }).finally(() => stopAgentServer(dir))
  const past = await pastResults({ request, gh })
  for (const { number } of past) view.entry(`✓ #${number} hecho`)
  const end = await runQueue({ request, gh, start, past, onChange: save })
  summarize(view, { end, ms: Date.now() - startedAt })
  if (end.failure) process.exitCode = 1
  else if (end.results.every((r) => r.outcome === 'done')) rmSync(path)
}

if (import.meta.main)
  await main().catch((error) => {
    log(shortError(error))
    process.exitCode = 1
  })
