// Only the paths matter, so the files are never loaded: the keys of import.meta.glob are enough, and
// no Node types are needed. Nothing matches while apps/marketing has no help articles yet.
const files = import.meta.glob(
  '../../../../../../../../apps/marketing/src/content/docs/*/**/*.{md,mdx}',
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
