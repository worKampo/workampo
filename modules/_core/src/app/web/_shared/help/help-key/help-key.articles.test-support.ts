// The text of each article by its path. With import.meta.glob no Node types are needed.
const files = import.meta.glob<string>(
  '../../../../../../../../apps/marketing/src/content/docs/*/**/*.{md,mdx}',
  { query: '?raw', import: 'default', eager: true },
)

const DOCS = '/content/docs/'

// The keys of the help articles (ADR-0025): the path under each locale, without the extension; the
// help's home (index) and the news (changelog/, ADR-0086) are not articles of a page.
export function articleKeys(): string[] {
  const keys = new Set<string>()
  for (const file of Object.keys(files)) {
    const inLocale = file.slice(file.indexOf(DOCS) + DOCS.length)
    const key = inLocale.slice(inLocale.indexOf('/') + 1).replace(/\.mdx?$/, '')
    if (key === 'index' || key.endsWith('/index') || key.startsWith('changelog/')) continue
    keys.add(key)
  }
  return [...keys].sort()
}

// The ids of the sections of an article in one language: none if it is not written.
export function articleSections(language: string, key: string): string[] {
  const path = Object.keys(files).find((file) => file.endsWith(`${DOCS}${language}/${key}.md`))
  const text = path === undefined ? '' : (files[path] ?? '')
  return [...text.matchAll(/<h2 id="([^"]+)">/g)].map(([, id = '']) => id)
}
