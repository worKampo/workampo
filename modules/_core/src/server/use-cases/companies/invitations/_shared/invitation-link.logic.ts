import { base64Url } from '@workampo/server/crypto/base64-url'

const RANDOM_BYTES = 32

// What the link of an invitation carries: the 16 bytes of the company's id, which lead to its shard with no index to
// keep in step, and 32 random ones. It says neither the name nor the address of the company.
export function newInvitationToken(tenantId: string): string {
  const company = tenantId.replaceAll('-', '').match(/../g) ?? []

  return base64Url(
    Uint8Array.of(
      ...company.map((byte) => Number.parseInt(byte, 16)),
      ...crypto.getRandomValues(new Uint8Array(RANDOM_BYTES)),
    ),
  )
}

export const invitationLink = (publicBaseUrl: string, token: string): string =>
  new URL(`/invite/${token}`, publicBaseUrl).href
