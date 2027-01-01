type HelpTopic = 'start' | 'team' | 'company' | 'account'
type Guide = { key: string; topic: HelpTopic }

/** The topics of the help, in the order they are shown. */
export const HELP_TOPICS: readonly HelpTopic[] = ['start', 'team', 'company', 'account']

/**
 * The published guides, in the order they are read: the home, the index, «previous» and «next» and the Worker
 * all read this list. The key is the app's (`/docs/<key>`) and the name of its markdown files.
 */
export const HELP_GUIDES = [
  { key: 'invitation', topic: 'start' },
  { key: 'home', topic: 'start' },
  { key: 'team', topic: 'team' },
  { key: 'roles', topic: 'team' },
  { key: 'structure', topic: 'company' },
  { key: 'settings', topic: 'company' },
  { key: 'history', topic: 'company' },
  { key: 'account', topic: 'account' },
] as const satisfies Guide[]

export type GuideKey = (typeof HELP_GUIDES)[number]['key']

/** The nearest published guide up from a key: `team/member` → `team`. What it returns is always the list's. */
export function nearestGuide<Key extends string>(
  key: string,
  guides: readonly { key: Key }[],
): Key | null {
  const above = guides.map((guide) => guide.key).filter((own) => `${key}/`.startsWith(`${own}/`))

  return above.sort((one, other) => other.length - one.length)[0] ?? null
}

/** The guides before and after one, in the order they are read. */
export function guidesAround<Key extends string>(key: Key, guides: readonly { key: Key }[]) {
  const at = guides.findIndex((guide) => guide.key === key)

  return { previous: guides[at - 1]?.key ?? null, next: guides[at + 1]?.key ?? null }
}
