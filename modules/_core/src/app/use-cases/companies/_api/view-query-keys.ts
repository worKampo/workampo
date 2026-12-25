import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'

// The person's own views of a table of a company, and the one they used last there.
export const viewsQueryKey = ({ slug, table }: { slug: string; table: ViewTable }) =>
  ['companies', 'views', slug, table] as const
