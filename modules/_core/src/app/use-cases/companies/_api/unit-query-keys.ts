// The keys of the structure of a company: the list, and what hangs from a unit. Apart from the others so the
// Estructura page, which loads on its own, shares no module with the shell for them.
export const unitsQueryKey = (slug: string) => ['companies', 'units', slug] as const
export const unitLimitQueryKey = (slug: string) => ['companies', 'unit-limit', slug] as const
export const unitAccessQueryKey = (slug: string, id: string) =>
  ['companies', 'unit-access', slug, id] as const
export const unitAccessQueryPrefix = (slug: string) => ['companies', 'unit-access', slug] as const
export const movePreviewQueryKey = (unit: { slug: string; id: string; parentId: string }) =>
  ['companies', 'move-preview', unit.slug, unit.id, unit.parentId] as const
export const deactivatePreviewQueryKey = (unit: { slug: string; id: string }) =>
  ['companies', 'deactivate-preview', unit.slug, unit.id] as const
