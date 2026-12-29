type Text = { id: string; body?: string | undefined }

/**
 * The sections of a text, from its markdown. Each is written with its id, the same in every language, so a link to it
 * does not change with the language: markdown's own id would.
 */
export function readingSections({ id: file, body = '' }: Text, headings: { text: string }[]) {
  if (headings.length > 0)
    throw new Error(`${file}: a section is written <h2 id="…">, not «## ${headings[0]?.text}»`)

  return [...body.matchAll(/<h2 id="([\w-]+)">(.+?)<\/h2>/g)].map(([, id = '', name = '']) => ({
    id,
    name,
  }))
}
