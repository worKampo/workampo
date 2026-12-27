// How each comment of an external review ended: the lines the agent writes while it looks at them.
export const ANSWERS = 'answers.md'

const LINE =
  /^\W*(\d+|resumen)\W+(?:(corregido)(?:\s+(?:en\s+)?`?([0-9a-f]{7,40})\b`?)?|descartado)[\s:·—-]+(.+)$/i
const ARROW = /\s*(?:→|->)\s*/
const LIMIT = 160

export const short = (text) => (text.length > LIMIT ? `${text.slice(0, LIMIT - 1)}…` : text)

function parseLine(line) {
  const [, id, fixed, commit, text] = line.trim().match(LINE) ?? []
  if (!id) return []
  const [said, ...why] = text.split(ARROW)
  // Without an arrow, the whole line is the reason.
  const isPair = !fixed && why.length > 0
  return [
    {
      ...{ id: Number(id) || null, isFixed: Boolean(fixed), commit },
      ...{ said: isPair ? said : '', text: isPair ? why.join(' → ') : text },
    },
  ]
}

/** [{ id, isFixed, commit, said, text }]: `id` is null for what is only in the review's summary. */
export function parseAnswers(file) {
  const answers = file.split('\n').flatMap(parseLine)
  // After a cut a comment may have two lines: the last one counts.
  const isLast = ({ id }, index) =>
    !id || !answers.slice(index + 1).some((later) => later.id === id)
  return answers.filter(isLast)
}

/**
 * "1 corregido y subido, 1 descartado", and why each was dismissed. What is only in the summary is
 * not a comment on the code: it gives its reason and is not counted.
 */
export function answersText(answers) {
  const onCode = answers.filter(({ id }) => id)
  const fixed = onCode.filter((answer) => answer.isFixed).length
  const dismissed = onCode.length - fixed
  const counts = [
    fixed && (fixed === 1 ? '1 corregido y subido' : `${fixed} corregidos y subidos`),
    dismissed && `${dismissed} ${dismissed === 1 ? 'descartado' : 'descartados'}`,
  ]
  const unfixed = answers.filter((answer) => !answer.isFixed)
  const reasons = unfixed.map(({ said, text }) =>
    short(said ? `${said} → no era problema: ${text}` : text),
  )
  return { counts: counts.filter(Boolean).join(', '), reasons }
}
