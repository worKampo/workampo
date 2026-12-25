type Texts = Record<string, unknown>

// One chunk per language and namespace, fetched when a screen needs it (ADR-0073 point 4); the API never
// imports this module. The list travels in the app's first load: without the translators' notes nor the
// texts of worKampo's web, which the app never shows.
const files = import.meta.glob<Texts>(
  ['./locales/*/*.json', '!./locales/_context/*', '!./locales/*/{landing,help}.json'],
  { import: 'default' },
)

export async function loadNamespace({
  language,
  namespace,
}: {
  language: string
  namespace: string
}): Promise<Texts> {
  const load = files[`./locales/${language}/${namespace}.json`]
  if (!load) throw new Error(`No texts of ${namespace} in ${language}`)

  return load()
}
