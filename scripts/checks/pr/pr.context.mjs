// What the PR checks read, from git and gh through one injectable runner.
import { execFileSync } from 'node:child_process'
import { parseAddedLines, parseLog, parseNameStatus } from './pr.git-output.mjs'

const BRANCH = /^(feature|bugfix|hotfix)\/(\d+)-[a-z0-9-]+$/
const RENOVATE_EMAIL = /^\d+\+renovate\[bot\]@users\.noreply\.github\.com$/

// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
export const defaultRun = (file, args, options = {}) =>
  execFileSync(file, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  })

export function branchTicket(ref) {
  const match = ref?.match(BRANCH)
  return match ? Number(match[2]) : null
}

export function isRenovateRun({ ref, commits, prAuthor }) {
  return (
    prAuthor === 'renovate[bot]' &&
    !!ref?.startsWith('renovate/') &&
    commits.length > 0 &&
    commits.every((c) => c.name === 'renovate[bot]' && RENOVATE_EMAIL.test(c.email))
  )
}

const notFound = (error) => /HTTP 404/.test(`${error.stderr ?? ''}${error.message}`)

/** `range`: what is compared, the commits of a PR unless it says something else. */
export function createContext({ env, run = defaultRun, commitEmail, range }) {
  const cache = new Map()
  const once = (key, compute) => {
    if (!cache.has(key)) cache.set(key, compute())
    return cache.get(key)
  }
  const git = (args) => run('git', args)
  const gh = (args) => run('gh', args)
  const { BASE_SHA: base, HEAD_SHA: head, HEAD_REF: ref, GH_REPO: repo } = env
  const compared = range ?? [`${base}...${head}`]
  const ctx = {
    env,
    run,
    git,
    gh,
    repo,
    ticket: branchTicket(ref),
    commitEmail,
    commits: () =>
      once('commits', () =>
        parseLog(git(['log', '--format=%H%x1f%ae%x1f%an', `${base}..${head}`])),
      ),
    nameStatus: () =>
      once('nameStatus', () => parseNameStatus(git(['diff', '--name-status', '-z', ...compared]))),
    // One diff per file, named from the -z listing, so the patch text never decides the file.
    addedLines: () =>
      once('added', () =>
        ctx
          .nameStatus()
          .filter((entry) => entry.status !== 'D')
          .flatMap(({ paths }) =>
            parseAddedLines(
              git([
                'diff',
                '-U0',
                '--no-color',
                '--no-ext-diff',
                ...compared,
                '--',
                ...paths.map((path) => `:(literal)${path}`),
              ]),
              paths.at(-1),
            ),
          ),
      ),
    showFile: (path) => {
      try {
        return git(['show', `${head}:${path}`])
      } catch {
        return null
      }
    },
    isRenovate: () =>
      once('renovate', () =>
        isRenovateRun({ ref, commits: ctx.commits(), prAuthor: env.PR_AUTHOR }),
      ),
    /** An issue as { state, pull_request }, or null when it does not exist. */
    issue: (number) => {
      try {
        return JSON.parse(gh(['api', `repos/${repo}/issues/${number}`]))
      } catch (error) {
        if (notFound(error)) return null
        throw error
      }
    },
  }
  return ctx
}
