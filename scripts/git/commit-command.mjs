// Reads a `git commit` out of a shell command line, for the agents' hook that checks its message before
// it runs (.claude/hooks/commit-message.mjs, #576). Only plain quoting is understood: anything the
// shell would compute (a substitution, a here-doc, a variable) gives no message, never a wrong one.
const SEPARATORS = new Set(['&&', '||', ';', '|', '&'])
// Commands that change the folder: after one, the branch the commit lands on is not known here.
const CHANGES_FOLDER = new Set([
  'cd',
  'pushd',
  'popd',
  'chdir',
  'Set-Location',
  'sl',
  'Push-Location',
])

// Words of a command line with '…' and "…" quoting and \ escapes; null if the shell would compute
// part of it.
export function words(line) {
  if (/\$\(|`|<<|@'|@"|\$[A-Za-z_{]/.test(line)) return null
  const out = []
  let word = null
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quote) {
      if (c === quote) quote = null
      else if (c === '\\' && quote === '"' && i + 1 < line.length) word += line[++i]
      else word += c
    } else if (c === "'" || c === '"') {
      quote = c
      word ??= ''
    } else if (/\s/.test(c)) {
      if (word !== null) out.push(word)
      word = null
    } else if ('&|;'.includes(c)) {
      if (word !== null) out.push(word)
      word = null
      const two = line.slice(i, i + 2)
      if (two === '&&' || two === '||') i++
      out.push(two === '&&' || two === '||' ? two : c)
    } else if (c === '\\' && i + 1 < line.length) word = (word ?? '') + line[++i]
    else word = (word ?? '') + c
  }
  if (quote) return null
  if (word !== null) out.push(word)
  return out
}

/**
 * The first `git [-C <dir>] [-c <k=v>] commit …` of the line: { dir, messages, files }, or
 * null when there is none or it cannot be read: after a change of folder (its branch is unknown), or
 * with --trailer (git adds it to the message before commit-msg). The commit-msg hook checks those.
 */
export function commitArgs(line) {
  const all = words(line)
  if (!all) return null
  for (let i = 0; i < all.length; i++) {
    const starts = i === 0 || SEPARATORS.has(all[i - 1])
    if (starts && CHANGES_FOLDER.has(all[i])) return null
    if (all[i] !== 'git' || !starts) continue
    let j = i + 1
    let dir
    while (all[j] === '-C' || all[j] === '-c') {
      if (all[j] === '-C') dir = all[j + 1]
      j += 2
    }
    if (all[j] !== 'commit') continue
    const parsed = { dir, messages: [], files: [] }
    for (let k = j + 1; k < all.length && !SEPARATORS.has(all[k]); k++) {
      const arg = all[k]
      if (arg === '--trailer' || arg.startsWith('--trailer=')) return null
      const value = (long, short) => {
        if (arg === long || arg === short) return all[++k]
        if (arg.startsWith(`${long}=`)) return arg.slice(long.length + 1)
        if (short && arg.startsWith(short) && !arg.startsWith('--')) return arg.slice(short.length)
        return undefined
      }
      // -am "…": a cluster of short flags that ends in m takes the next word.
      const message = /^-[a-zA-Z]+m$/.test(arg) ? all[++k] : value('--message', '-m')
      if (message !== undefined) parsed.messages.push(message)
      else {
        const file = value('--file', '-F')
        if (file !== undefined) parsed.files.push(file)
      }
    }
    return parsed
  }
  return null
}

// The message git would use, or null when the line does not hold it (an editor, -F -).
export function messageOf(parsed, readFile) {
  if (parsed.messages.length) return `${parsed.messages.join('\n\n')}\n`
  const [file] = parsed.files
  if (!file || file === '-') return null
  try {
    return readFile(file)
  } catch {
    return null
  }
}
