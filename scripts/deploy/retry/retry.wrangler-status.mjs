// Loaded into Wrangler with --import: Wrangler does not print the status of a failed request, so when
// it ends badly this says whether the last answer of the Cloudflare API was a 5xx, which is worth a retry.
import { subscribe } from 'node:diagnostics_channel'
import { writeSync } from 'node:fs'

const API = new URL(process.env.CLOUDFLARE_API_BASE_URL || 'https://api.cloudflare.com').origin
let last = 0

// The channel of undici, which makes every request of Wrangler.
subscribe('undici:request:headers', ({ request, response }) => {
  if (String(request.origin) === API) last = response.statusCode
})
process.on('exit', (code) => {
  if (code && last >= 500) writeSync(2, `The Cloudflare API answered HTTP ${last}\n`)
})
