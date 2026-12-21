import { type APIRequestContext, expect } from '@playwright/test'

// Ticket #73: the units API as a signed-in person calls it, and what it answers.

type UnitRow = {
  id: string
  parentId: string | null
  name: string
  kind: string
  isActive: boolean
  admins?: unknown
}

export const unitsPath = (slug: string, path = '') => `/api/t/${slug}/units${path}`

// The mark of a preview that answered 200; a placeholder when it did not.
async function previewMarkOf(pending: Promise<{ status(): number; json(): Promise<unknown> }>) {
  const response = await pending
  if (response.status() !== 200) return 'none'
  const { previewMark } = (await response.json()) as { previewMark?: string }

  return previewMark ?? 'none'
}

// The units API of a company, for the person signed in on `api`.
export function unitsApi(api: APIRequestContext, slug: string) {
  return {
    list: () => api.get(unitsPath(slug)),
    // A fresh Idempotency-Key each time, unless the caller passes one (a retry).
    create: (data: Record<string, unknown>, key: string = crypto.randomUUID()) =>
      api.post(unitsPath(slug), { headers: { 'Idempotency-Key': key }, data }),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch(unitsPath(slug, `/${id}`), { data }),
    // Confirms what the preview shows: fetches the preview and sends its mark. When the preview is not 200 (a refusal
    // the scenario expects), a placeholder mark lets the confirmation answer the same refusal.
    move: async (id: string, parentId: string) =>
      api.post(unitsPath(slug, `/${id}/move`), {
        data: {
          parentId,
          previewMark: await previewMarkOf(
            api.get(unitsPath(slug, `/${id}/move-preview?parentId=${parentId}`)),
          ),
        },
      }),
    // The confirmation with the body the scenario chooses, a stale or missing mark.
    moveWith: (id: string, data: Record<string, unknown>) =>
      api.post(unitsPath(slug, `/${id}/move`), { data }),
    preview: (id: string, parentId: string) =>
      api.get(unitsPath(slug, `/${id}/move-preview?parentId=${parentId}`)),
    access: (id: string) => api.get(unitsPath(slug, `/${id}/access`)),
    // What deactivating a unit changes: the units that stop giving access and the people who lose it.
    deactivatePreview: (id: string) => api.get(unitsPath(slug, `/${id}/deactivate-preview`)),
    deactivate: async (id: string) =>
      api.post(unitsPath(slug, `/${id}/deactivate`), {
        data: {
          previewMark: await previewMarkOf(api.get(unitsPath(slug, `/${id}/deactivate-preview`))),
        },
      }),
    deactivateWith: (id: string, data: Record<string, unknown>) =>
      api.post(unitsPath(slug, `/${id}/deactivate`), { data }),
    reactivate: (id: string) => api.post(unitsPath(slug, `/${id}/reactivate`), { data: {} }),
  }
}

// The company's own context: its name and the role of the person, what every company page asks first.
export const context = (api: APIRequestContext, slug: string) => api.get(`/api/t/${slug}/`)

export async function units(api: APIRequestContext, slug: string) {
  const response = await api.get(unitsPath(slug))
  expect(response.status()).toBe(200)

  return ((await response.json()) as { items: UnitRow[] }).items
}

// The tree as a comparable snapshot: who is where, with which name and kind, and whether it is active.
export async function snapshot(api: APIRequestContext, slug: string) {
  return (await units(api, slug))
    .map(({ id, parentId, name, kind, isActive }) => ({ id, parentId, name, kind, isActive }))
    .sort((a, b) => a.id.localeCompare(b.id))
}
