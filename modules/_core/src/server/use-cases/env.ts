import type { AppEnv as PlatformAppEnv } from '@workampo/server/env/app-env'
import type { PlatformEnv } from '@workampo/server/env/env'
import { z } from 'zod'

const optionalText = z.string().optional()
const threshold = z.coerce.number().int().positive()
const common = {
  RATE_LIMIT_CODE_REQUESTS_PER_EMAIL: threshold,
  RATE_LIMIT_CODE_REQUESTS_PER_IP: threshold,
  RATE_LIMIT_CODE_ATTEMPTS_PER_EMAIL: threshold,
  RATE_LIMIT_COMPANY_CREATES_PER_USER: threshold,
  RATE_LIMIT_COMPANY_CREATES_PER_IP: threshold,
  RATE_LIMIT_CHANGES_PER_COMPANY: threshold,
  RATE_LIMIT_WINDOW_SECONDS: threshold,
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

const coreSchema = z
  .discriminatedUnion('IDENTITY_PROVIDER', [
    z.object({ IDENTITY_PROVIDER: z.literal('fake'), ...common }),
    z.object({
      IDENTITY_PROVIDER: z.literal('workos'),
      WORKOS_API_KEY: z.string().min(1),
      WORKOS_CLIENT_ID: z.string().min(1),
      ...common,
    }),
  ])
  .refine((env) => env.TENANT_ROUTING !== 'subdomain' || !!env.TENANT_HOST_SUFFIX, {
    path: ['TENANT_HOST_SUFFIX'],
    message: 'TENANT_HOST_SUFFIX is required when TENANT_ROUTING is subdomain',
  })

export type Bindings = Env & z.input<typeof extraVariablesSchema>

export type CoreEnv = z.infer<typeof coreSchema>

export type ParsedEnv = PlatformEnv & CoreEnv

export type AppEnv = PlatformAppEnv<CoreEnv, Bindings>

// Only the local vars name a provider; stg and prod fall back to the real one.
export function parseCoreEnv(bindings: Bindings): CoreEnv {
  return coreSchema.parse({
    ...bindings,
    IDENTITY_PROVIDER: bindings.IDENTITY_PROVIDER ?? 'workos',
  })
}
