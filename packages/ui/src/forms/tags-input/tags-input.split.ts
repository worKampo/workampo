const SEPARATOR = /[,;\s]+/

// The complete values of a text and what is still being written: the last one, unless the text is `whole` or ends in a
// separator. Those already taken, whatever their case, and the repeated ones are left out.
export function splitTags(
  text: string,
  { whole, taken }: { whole: boolean; taken: readonly string[] },
): { complete: string[]; rest: string } {
  const parts = text.split(SEPARATOR)
  const rest = whole ? '' : (parts.pop() ?? '')
  const seen = new Set(taken.map((value) => value.toLowerCase()))
  const complete = parts.filter((part) => {
    const key = part.toLowerCase()
    if (part === '' || seen.has(key)) return false
    seen.add(key)

    return true
  })

  return { complete, rest }
}
