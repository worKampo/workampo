// Ticket cycle commands (ADR-0092): node scripts/work/work.mjs [command] [args]
// gh and git run as child processes with argument arrays; tokens only travel through the environment.
import { execFileSync, spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { connect } from 'node:net'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { boardMove } from './board-move/board-move.mjs'
import { boardSort } from './board-sort/board-sort.mjs'
import { close } from './close/close.mjs'
import { commit, parseCommitArgs } from './commit/commit.mjs'
import { assertIdentity, ensureAppToken } from './github/identity.mjs'
import { inbox } from './inbox/inbox.mjs'
import { issueComment, issueCreate, issueEdit } from './issue/issue.mjs'
import { merge } from './merge/merge.mjs'
import { next } from './next/next.mjs'
import { order } from './order/order.mjs'
import { pr } from './pr/pr.mjs'
import { progress } from './progress/progress.mjs'
import { block, subIssue } from './relations/relations.mjs'
import { resume } from './resume/resume.mjs'
import { review } from './review/review.mjs'
import { screens } from './screens/screens.mjs'
import { start } from './start/start.mjs'
import { help, status } from './status/status.mjs'
import { syncMaster } from './sync/sync.mjs'
import { run as runCheck, verify } from './verify/verify.mjs'
import { parseArgs } from './work-args/work-args.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))

// Started through `pnpm work`, npm_execpath is pnpm's own script: Node cannot spawn pnpm.cmd without a shell.
// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
function run(command, args, { input, isVisible = false, cwd = ROOT, env } = {}) {
  const [file, fileArgs] =
    command === 'pnpm' && process.env.npm_execpath
      ? [process.execPath, [process.env.npm_execpath, ...args]]
      : [command, args]
  const output = isVisible ? 'inherit' : 'pipe'
  try {
    return execFileSync(file, fileArgs, {
      cwd,
      env: env && { ...process.env, ...env },
      encoding: 'utf8',
      input,
      stdio: [input == null ? 'ignore' : 'pipe', output, output],
      maxBuffer: 64 * 1024 * 1024,
    })
  } catch (error) {
    // A captured command may write its cause to stdout; a visible one has none captured.
    const detail =
      error.stderr?.toString().trim() ||
      (!isVisible && error.stdout?.toString().trim()) ||
      error.message
    throw new Error(`${command} ${args[0]} failed: ${detail}`)
  }
}

async function prompt(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return await rl.question(question)
  } finally {
    rl.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const io = {
    run,
    prompt,
    env: process.env,
    exists: existsSync,
    readFile: (path) => readFileSync(path, 'utf8'),
    writeFile: (path, text) => {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
    },
    list: readdirSync,
    remove: (path) => rmSync(path, { recursive: true, force: true }),
    platform: process.platform,
    isServing: (url) =>
      fetch(url, { signal: AbortSignal.timeout(2000) }).then(
        (response) => response.ok,
        () => false,
      ),
    // localhost with Node's autoSelectFamily tries both IPv4 and IPv6 listeners.
    isListening: (port) =>
      new Promise((done) => {
        const socket = connect({ port, host: 'localhost', timeout: 1000 })
        const finish = (isOpen) => {
          socket.destroy()
          done(isOpen)
        }
        socket.once('connect', () => finish(true))
        socket.once('error', () => finish(false))
        socket.once('timeout', () => finish(false))
      }),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    spawnDetached: (command, { args: commandArgs, cwd, log, env }) => {
      mkdirSync(dirname(log), { recursive: true })
      const out = openSync(log, 'a')
      const child = spawn(command, commandArgs, {
        cwd,
        env: env && { ...process.env, ...env },
        detached: true,
        stdio: ['ignore', out, out],
      })
      child.unref()
      return child.pid
    },
    now: () => new Date(),
    log: console.log,
    warn: console.error,
    isInteractive: process.stdin.isTTY && process.stdout.isTTY,
  }
  const main = async () => {
    const [first, ...rest] = process.argv.slice(2)
    // commit takes words, not issue numbers: it parses its own arguments.
    const args = first === 'commit' ? parseCommitArgs(rest) : parseArgs(process.argv.slice(2))
    const config = parse(readFileSync(join(ROOT, 'project.yaml'), 'utf8'))
    const commands = {
      help: () => help(io, config),
      status,
      inbox,
      resume,
      start,
      next,
      order,
      pr,
      commit,
      close,
      sync: syncMaster,
      verify,
      run: runCheck,
      screens,
      issue: (io, context) =>
        ({ create: issueCreate, comment: issueComment, edit: issueEdit })[args.subcommand](
          io,
          context,
        ),
      board: (io, context) => (args.subcommand === 'sort' ? boardSort : boardMove)(io, context),
      block,
      'sub-issue': subIssue,
      review: (io, { args, config }) => {
        if (args.reply) assertIdentity(config, io)
        return review(io, { args, config })
      },
      progress,
      merge,
    }
    // commit is checked locally: it never reads GitHub (the PRD comes from start, kept in git config).
    if (!['help', 'run', 'commit', 'screens'].includes(args.command)) ensureAppToken(io)
    // A GH_TOKEN already set is not trusted: the write verbs check it is the App's.
    if (
      ['issue', 'board', 'block', 'sub-issue', 'progress', 'merge'].includes(args.command) &&
      !args.dryRun
    )
      assertIdentity(config, io)
    await commands[args.command](io, { args, config })
  }
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
