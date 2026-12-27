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

const COMPANY_BYTES = 16
// 48 bytes in base64url, with no padding.
const TOKEN = /^[A-Za-z0-9_-]{64}$/

// The company a complete token leads to, or null for one cut short or made up. It says nothing of whether it exists.
export function companyOfToken(token: string): string | null {
  if (!TOKEN.test(token)) return null
  const bytes = atob(token.replaceAll('-', '+').replaceAll('_', '/'))
  const hex = Array.from(bytes.slice(0, COMPANY_BYTES), (char) =>
    char.charCodeAt(0).toString(16).padStart(2, '0'),
  ).join('')

  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

export const invitationLink = (publicBaseUrl: string, token: string): string =>
  new URL(`/invite/${token}`, publicBaseUrl).href
