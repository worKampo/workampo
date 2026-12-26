import type { createInvitations } from '#app/use-cases/companies/_api/invitations.api'

export type CreatedInvitation = Awaited<ReturnType<typeof createInvitations>>['items'][number]
