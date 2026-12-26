import { base64Url } from './base64-url'

// 32 random bytes in base64url: session tokens and OAuth states.
export const randomToken = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)))
