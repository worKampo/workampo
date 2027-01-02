import { screen, within } from '@testing-library/react'
import { renderApp } from '../../../../_shared/testing/_shared/render-app'
import { ANA, invitationOf, teamApi } from '../team.page.test-support'

// «Invitar miembros» open, with what it sends.

type Options = NonNullable<Parameters<typeof teamApi>[0]>
type Sent = { key: string | null; items: { email: string; roleKey: string; unitId: string }[] }

export async function openForm({
  answer,
  search = '',
  ...options
}: Options & {
  answer?: (sent: Sent) => Response
  search?: string
} = {}) {
  const sent: Sent[] = []
  const rendered = renderApp({
    path: `/c/northwind/team?panel=invite${search}`,
    answer: teamApi({
      items: [ANA],
      invitations: async (_, request) => {
        const { items } = (await request.json()) as Pick<Sent, 'items'>
        const last = { key: request.headers.get('idempotency-key'), items }
        sent.push(last)
        const created = items.map(({ email }) => invitationOf(email.split('@')[0] ?? ''))
        return answer?.(last) ?? Response.json({ items: created }, { status: 201 })
      },
      ...options,
    }),
  })
  const drawer = within(await screen.findByRole('dialog', { name: 'Invitar miembros' }))
  const field = await drawer.findByRole('textbox', { name: 'Direcciones de email' })

  return { ...rendered, drawer, field, sent }
}
