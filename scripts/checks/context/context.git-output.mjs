// Parsers of git's output that the PR context reads: the log, the name-status listing, added lines.

export function parseLog(text) {
  return text
    .split('\x1e')
    .filter((record) => record.trim())
    .map((record) => {
      const [header, ...files] = record.split('\n')
      const [sha, email, name, reopens = '', parents = ''] = header.split('\x1f')
      const ids = reopens.split(',').map((id) => id.trim())
      const isMerge = parents.trim().split(/\s+/).length > 1
      return {
        sha,
        email,
        name,
        reopens: ids.filter(Boolean),
        isMerge,
        files: files.filter(Boolean),
      }
    })
}

// `git diff --name-status -z`: deletions keep the old path, renames and copies give both.
export function parseNameStatus(text) {
  const tokens = text.split('\0')
  const entries = []
  for (let i = 0; i < tokens.length && tokens[i]; ) {
    const status = tokens[i][0]
    const paths = 'RC'.includes(status) ? tokens.slice(i + 1, i + 3) : [tokens[i + 1]]
    entries.push({ status, paths })
    i += 1 + paths.length
  }
  return entries
}

// Headers only count outside hunks; inside one, the counts of `@@ -a,b +c,d @@` say how many
// lines are content, so an added line that looks like `+++ b/x` cannot switch the file.
export function parseAddedLines(diff, file) {
  const added = []
  let line = 0
  let oldLeft = 0
  let newLeft = 0
  for (const text of diff.split('\n')) {
    if (oldLeft > 0 || newLeft > 0) {
      if (text.startsWith('+')) {
        added.push({ file, line: line++, text: text.slice(1) })
        newLeft--
      } else if (text.startsWith('-')) oldLeft--
      else if (text.startsWith(' ')) {
        line++
        oldLeft--
        newLeft--
      } else if (!text.startsWith('\\')) throw new Error(`${file}: malformed hunk line: ${text}`)
      continue
    }
    const hunk = text.match(/^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/)
    if (!hunk) continue
    oldLeft = Number(hunk[1] ?? 1)
    line = Number(hunk[2])
    newLeft = Number(hunk[3] ?? 1)
  }
  if (oldLeft > 0 || newLeft > 0) throw new Error(`${file}: truncated hunk`)
  return added
}

// The records of `git ls-tree -z`: `<mode> <type> <object>\t<path>`, each ended by NUL.
export const treeEntries = (text) =>
  text
    .split('\0')
    .filter(Boolean)
    .map((record) => {
      const tab = record.indexOf('\t')
      const [mode, type, oid] = record.slice(0, tab).split(' ')
      return { mode, type, oid, path: record.slice(tab + 1) }
    })
