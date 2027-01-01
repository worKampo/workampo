import type { AppEnv as PlatformAppEnv } from '@workampo/server/env/app-env'
import type { PlatformEnv } from '@workampo/server/env/env'
import { z } from 'zod'

const optionalText = z.string().optional()
const threshold = z.coerce.number().int().positive()
// The limits of signing in, the same in the app and in the backoffice.
const codeLimits = {
  RATE_LIMIT_CODE_REQUESTS_PER_EMAIL: threshold,
  RATE_LIMIT_CODE_REQUESTS_PER_IP: threshold,
  RATE_LIMIT_CODE_ATTEMPTS_PER_EMAIL: threshold,
  RATE_LIMIT_WINDOW_SECONDS: threshold,
}
const common = {
  ...codeLimits,
  RATE_LIMIT_COMPANY_CREATES_PER_USER: threshold,
  RATE_LIMIT_COMPANY_CREATES_PER_IP: threshold,
  RATE_LIMIT_CHANGES_PER_COMPANY: threshold,
  // How many views a person can save in each table.
  SAVED_VIEWS_PER_TABLE: threshold,
  TENANT_ROUTING: z.enum(['path', 'subdomain']),
  PUBLIC_BASE_URL: z.url(),
  TENANT_HOST_SUFFIX: optionalText,
}

// Secrets the core reads beyond what `wrangler types` generates in Env.
const extraVariablesSchema = z.object({
  WORKOS_API_KEY: optionalText,
  WORKOS_CLIENT_ID: optionalText,
})

const fake = { IDENTITY_PROVIDER: z.literal('fake') }
const workos = {
  IDENTITY_PROVIDER: z.literal('workos'),
  WORKOS_API_KEY: z.string().min(1),
  WORKOS_CLIENT_ID: z.string().min(1),
}

const coreSchema = z
  .discriminatedUnion('IDENTITY_PROVIDER', [
    z.object({ ...fake, ...common }),
    z.object({ ...workos, ...common }),
  ])
  .refine((env) => env.TENANT_ROUTING !== 'subdomain' || !!env.TENANT_HOST_SUFFIX, {
    path: ['TENANT_HOST_SUFFIX'],
    message: 'TENANT_HOST_SUFFIX is required when TENANT_ROUTING is subdomain',
  })

// The backoffice's Worker has no more variables than these, so it asks for no more.
const boSchema = z.discriminatedUnion('IDENTITY_PROVIDER', [
  z.object({ ...fake, ...codeLimits }),
  z.object({ ...workos, ...codeLimits }),
])

export type Bindings = Env & z.input<typeof extraVariablesSchema>

export type CoreEnv = z.infer<typeof coreSchema>

export type ParsedEnv = PlatformEnv & CoreEnv

export type AppEnv = PlatformAppEnv<CoreEnv, Bindings>

// What the backoffice's Worker binds of what the app's does.
export type BoBindings = Pick<
  Bindings,
  | 'DB_GLOBAL'
  | 'DB_SHARD_1'
  | 'COPIES'
  | 'IDENTITY_PROVIDER'
  | 'WORKOS_API_KEY'
  | 'WORKOS_CLIENT_ID'
  | keyof typeof codeLimits
>

export type BoEnv = PlatformAppEnv<z.infer<typeof boSchema>, BoBindings>

// Only the local vars name a provider; stg and prod fall back to the real one.
export function parseCoreEnv(bindings: Bindings): CoreEnv {
  return coreSchema.parse(withProvider(bindings))
}

export const parseBoEnv = (bindings: BoBindings) => boSchema.parse(withProvider(bindings))

const withProvider = <B extends { IDENTITY_PROVIDER?: string }>(bindings: B) => ({
  ...bindings,
  IDENTITY_PROVIDER: bindings.IDENTITY_PROVIDER ?? 'workos',
})
