// `pnpm work merge`: the git reads. The gates are judged by the running checkout's code and files,
// so it must be a clean master at origin/master; the PR's diff is read with git at the head SHA
// GitHub gives, the SHA the merge is then asked for.
import { gitWithToken, remoteOf } from '../github/push.mjs'

const MASTER_REF = 'refs/remotes/origin/master'

// Over HTTPS with the App's token when there is one: origin is the person's SSH remote.
function fetch(io, { config, refspec }) {
  const gitArgs = ['fetch', remoteOf(config), refspec]
  const token = io.env?.GH_TOKEN
  return token ? gitWithToken(io.run, { gitArgs, token }) : io.run('git', gitArgs)
}

const revParse = (io, rev) => io.run('git', ['rev-parse', rev]).trim()

// The SHA of origin/master, once the running checkout is shown to be it, clean.
export function masterCheckout(io, { config }) {
  fetch(io, { config, refspec: `refs/heads/master:${MASTER_REF}` })
  const dirty = io.run('git', ['status', '--porcelain']).trim()
  const head = revParse(io, 'HEAD')
  const master = revParse(io, MASTER_REF)
  if (dirty || head !== master)
    throw new Error(
      [
        `merge judges a PR with master's gates, and this checkout is ${dirty ? 'not clean' : `at ${head.slice(0, 7)}, not origin/master ${master.slice(0, 7)}`}.`,
        'Run it from the main folder on an up-to-date master: pnpm work sync. Nothing was merged.',
      ].join('\n'),
    )
  return master
}

// The PR's head fetched; refused unless it is the SHA the API gave.
export function fetchHead(io, { config, number, sha }) {
  fetch(io, { config, refspec: `refs/pull/${number}/head` })
  const fetched = revParse(io, 'FETCH_HEAD')
  if (fetched !== sha)
    throw new Error(
      `PR #${number}'s head moved while it was read (GitHub ${sha.slice(0, 7)}, fetched ${fetched.slice(0, 7)}): run merge again. Nothing was merged.`,
    )
}

// Each changed path with the sides it exists on, from `git diff --name-status -z`: a rename gives
// its old path (gone at the head) and its new one (absent at the base).
function changedSides(text) {
  const sides = new Map()
  const fields = text.split('\0')
  for (let i = 0; i < fields.length && fields[i]; ) {
    const status = fields[i++][0]
    if (status === 'R' || status === 'C') {
      const [from, to] = [fields[i++], fields[i++]]
      if (status === 'R') sides.set(from, { before: true, after: false })
      sides.set(to, { before: false, after: true })
    } else sides.set(fields[i++], { before: status !== 'A', after: status !== 'D' })
  }
  return sides
}

// The records of `git ls-tree -z`: `<mode> <type> <object>\t<path>`, each ended by NUL.
const treeEntries = (text) =>
  text
    .split('\0')
    .filter(Boolean)
    .map((record) => {
      const tab = record.indexOf('\t')
      const [mode, type, oid] = record.slice(0, tab).split(' ')
      return { mode, type, oid, path: record.slice(tab + 1) }
    })

// The changed files between master and the head; `contentOf(file)`: its text at the merge base and
// at the head, null on a side it does not exist on, and its git mode at the head (null when it does
// not exist there); `filesAtBase(folder)`: every entry directly in that folder at the merge base,
// `{ path, mode, text }`, text null for a subfolder or a submodule. A read that fails throws.
export function readDiff(io, { master, sha }) {
  const base = io.run('git', ['merge-base', master, sha]).trim()
  const diff = ['diff', '--name-status', '-z', '-M', '--no-textconv', `${master}...${sha}`]
  const sides = changedSides(io.run('git', diff))
  const blob = (rev, file) => io.run('git', ['cat-file', 'blob', `${rev}:${file}`])
  // ls-tree reads its paths literally, so odd names match as given.
  const treeAt = (rev, path) => treeEntries(io.run('git', ['ls-tree', '-z', rev, '--', path]))
  const contentOf = (file) => {
    const side = sides.get(file)
    if (!side) return null
    return {
      before: side.before ? blob(base, file) : null,
      after: side.after ? blob(sha, file) : null,
      mode: side.after
        ? (treeAt(sha, file).find((entry) => entry.path === file)?.mode ?? null)
        : null,
    }
  }
  const filesAtBase = (folder) =>
    treeAt(base, `${folder}/`).map(({ mode, type, oid, path }) => ({
      path,
      mode,
      text: type === 'blob' ? io.run('git', ['cat-file', 'blob', oid]) : null,
    }))
  return { files: [...sides.keys()], contentOf, filesAtBase }
}

// Every path of the trees at these revisions.
export const treePaths = (io, revs) =>
  revs.flatMap((rev) =>
    io.run('git', ['ls-tree', '-r', '--name-only', '-z', rev]).split('\0').filter(Boolean),
  )
