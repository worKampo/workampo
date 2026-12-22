// What the PR checks read, from git and gh through one injectable runner.
import { execFileSync } from 'node:child_process'
import { parseAddedLines, parseLog, parseNameStatus, treeEntries } from './context.git-output.mjs'

const BRANCH = /^(feature|bugfix|hotfix)\/(\d+)-[a-z0-9-]+$/
const RENOVATE_EMAIL = /^\d+\+renovate\[bot\]@users\.noreply\.github\.com$/
const MISSING_PATH = /^fatal: path '.*' (?:does not exist in|exists on disk, but not in) '/m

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

export function createContext({ env, run = defaultRun, commitEmail }) {
  const cache = new Map()
  const once = (key, compute) => {
    if (!cache.has(key)) cache.set(key, compute())
    return cache.get(key)
  }
  const git = (args) => run('git', args)
  const gh = (args) => run('gh', args)
  const { BASE_SHA: base, HEAD_SHA: head, HEAD_REF: ref, GH_REPO: repo } = env
  const ticket = branchTicket(ref)
  // A path missing at that commit is null; any other failure (a bad commit) throws.
  const blobAt = (rev, path) => {
    try {
      return git(['show', '--no-textconv', `${rev}:${path}`])
    } catch (error) {
      if (MISSING_PATH.test(error.stderr ?? '')) return null
      throw error
    }
  }
  // `git ls-tree -z <rev> -- <path>`: ls-tree reads its paths literally, so odd names match as given.
  const treeAt = (rev, path) => treeEntries(git(['ls-tree', '-z', rev, '--', path]))

  const ctx = {
    env,
    run,
    git,
    gh,
    ref,
    repo,
    ticket,
    commitEmail,
    labels: (env.PR_LABELS ?? '')
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean),
    // A merge lists what differs from every parent: what its resolution introduced, and a file
    // both sides changed even when git combined it cleanly; never what only one side brought.
    commits: () =>
      once('commits', () =>
        parseLog(
          git([
            'log',
            '--reverse',
            '--topo-order',
            '--diff-merges=combined',
            '--format=%x1e%H%x1f%ae%x1f%an%x1f%(trailers:key=Reopen,valueonly,unfold,separator=%x2c)%x1f%P',
            '--name-only',
            `${base}..${head}`,
          ]),
        ),
      ),
    nameStatus: () =>
      once('nameStatus', () =>
        parseNameStatus(git(['diff', '--name-status', '-z', `${base}...${head}`])),
      ),
    changedFiles: () => [...new Set(ctx.nameStatus().flatMap((entry) => entry.paths))],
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
                `${base}...${head}`,
                '--',
                ...paths.map((path) => `:(literal)${path}`),
              ]),
              paths.at(-1),
            ),
          ),
      ),
    // The merge base of base and head, the side a three-dot diff compares head with.
    mergeBase: () => once('mergeBase', () => git(['merge-base', base, head]).trim()),
    // One file's content at the merge base and at the head, each null where the path does not exist,
    // and its git mode at the head (100644 a regular file, 120000 a symlink, 160000 a submodule),
    // null where it does not exist there. Any other git failure throws.
    contentOf: (path) =>
      once(`content:${path}`, () => ({
        before: blobAt(ctx.mergeBase(), path),
        after: blobAt(head, path),
        mode: treeAt(head, path).find((entry) => entry.path === path)?.mode ?? null,
      })),
    // Every entry directly in a folder at the merge base, `{ path, mode, text }`: text is the blob
    // (a symlink's target), null for a subfolder or a submodule. A git failure throws.
    filesAtBase: (folder) =>
      once(`base:${folder}`, () =>
        treeAt(ctx.mergeBase(), `${folder}/`).map(({ mode, type, oid, path }) => ({
          path,
          mode,
          text: type === 'blob' ? git(['cat-file', 'blob', oid]) : null,
        })),
      ),
    tree: () =>
      once('tree', () => git(['ls-tree', '-r', '--name-only', head]).split('\n').filter(Boolean)),
    // `git grep` exits 1 when nothing matches.
    grep: (pattern, paths) => {
      let out
      try {
        out = git(['grep', '-I', '-n', '-E', pattern, head, '--', ...paths])
      } catch (error) {
        if (error.status === 1) return []
        throw error
      }
      return out
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [file, number, ...text] = line.slice(head.length + 1).split(':')
          return { file, line: Number(number), text: text.join(':') }
        })
    },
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
    // PR_TITLE, else the API by PR_NUMBER, else no title (the workflow cannot be changed to pass it).
    title: () =>
      once('title', () => {
        if (env.PR_TITLE !== undefined) return env.PR_TITLE
        if (!env.PR_NUMBER) return ''
        return gh(['api', `repos/${repo}/pulls/${env.PR_NUMBER}`, '--jq', '.title']).trim()
      }),
    issue: () =>
      once('issue', () => {
        if (!ticket) return null
        try {
          return JSON.parse(
            gh([
              'api',
              `repos/${repo}/issues/${ticket}`,
              '--jq',
              '{state, labels: [.labels[].name], pull: (.pull_request != null)}',
            ]),
          )
        } catch (error) {
          if (notFound(error)) return null
          throw error
        }
      }),
    parent: () =>
      once('parent', () => {
        try {
          return Number(gh(['api', `repos/${repo}/issues/${ticket}/parent`, '--jq', '.number']))
        } catch (error) {
          if (notFound(error)) return null
          throw error
        }
      }),
  }
  return ctx
}
