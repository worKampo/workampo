// SQL for the critical paths (scripts/lib/critical-paths/critical-paths.mjs): a migration's text without its
// comments, for the comment-only comparison.

export const SQL = /\.sql$/

// Where each quote of SQL closes: '' and "" escape their quote, `` likewise, [ ] has no escape.
const CLOSE = { "'": "'", '"': '"', '`': '`', '[': ']' }

// A SQL text with its `--` and `/* */` comments outside quotes dropped and its spacing outside
// quotes made one space; a quote keeps its text as it is, spacing included. Null when a quote or a
// block comment never closes.
export function sqlTokens(text) {
  let out = ''
  let space = false
  // Code goes out after one space for any run of spacing and comments before it, none at the start.
  const emit = (code) => {
    out += (space && out ? ' ' : '') + code
    space = false
  }
  let i = 0
  while (i < text.length) {
    const char = text[i]
    const close = CLOSE[char]
    if (close) {
      let end = text.indexOf(close, i + 1)
      while (end >= 0 && close !== ']' && text[end + 1] === close)
        end = text.indexOf(close, end + 2)
      if (end < 0) return null
      emit(text.slice(i, end + 1))
      i = end + 1
    } else if (text.startsWith('--', i)) {
      const end = text.indexOf('\n', i)
      space = true
      i = end < 0 ? text.length : end
    } else if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2)
      if (end < 0) return null
      space = true
      i = end + 2
    } else {
      if (/\s/.test(char)) space = true
      else emit(char)
      i++
    }
  }
  return [out]
}
