export type EntryDestination =
  | { kind: 'create' }
  | { kind: 'choose' }
  | { kind: 'company'; url: string }
  | { kind: 'last'; slug: string; url: string }

type CompanyPage = { items: { slug: string; altKey: string | null; url: string }[]; total: number }

// `lastCompany`: the code of the company opened last, wherever the client keeps it. Only the list says it is still mine.
export function entryDestination(
  { items, total }: CompanyPage,
  lastCompany?: string,
): EntryDestination {
  if (total === 0) return { kind: 'create' }
  const [only] = items
  if (total === 1 && only) return { kind: 'company', url: only.url }
  const last = lastCompany ? items.find(({ altKey }) => altKey === lastCompany) : undefined
  if (last) return { kind: 'last', slug: last.slug, url: last.url }

  return { kind: 'choose' }
}
