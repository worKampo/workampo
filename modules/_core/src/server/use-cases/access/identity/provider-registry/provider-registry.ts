import type { Hono } from 'hono'
import { chooseProvider } from '#domain/_shared/choose-provider/choose-provider'
import type { IdentityProviderKey } from '#domain/_shared/identity'
import type { AppEnv } from '../../../env'
import { mountFakeConsentPage } from '../fake-consent/fake-consent'
import { fakeProvider } from '../fake-provider/fake-provider'
import type { IdentityProvider } from '../identity-provider/identity-provider'
import { workosProvider } from '../workos-provider/workos-provider'

// Set by wrangler.jsonc: true only in the local bundle, so stg and prod drop the fake.
declare const __ALLOW_FAKE_IDENTITY__: boolean

type ProviderEnv = { IDENTITY_PROVIDER: 'workos'; WORKOS_API_KEY: string; WORKOS_CLIENT_ID: string }

const ADAPTERS: Record<IdentityProviderKey, (env: ProviderEnv) => IdentityProvider> = {
  workos: (env) => workosProvider({ apiKey: env.WORKOS_API_KEY, clientId: env.WORKOS_CLIENT_ID }),
}

// The fake stands in for every provider, and only where the local vars name it.
export function identityProvider(
  env: { IDENTITY_PROVIDER: 'fake' } | ProviderEnv,
): IdentityProvider {
  if (env.IDENTITY_PROVIDER === 'fake') {
    if (__ALLOW_FAKE_IDENTITY__) return fakeProvider

    throw new Error('IDENTITY_PROVIDER=fake works only in the local bundle')
  }

  const key = chooseProvider<IdentityProviderKey>({
    userProviders: [],
    countryProviders: {},
    defaultProvider: 'workos',
  })

  return ADAPTERS[key](env)
}

// Pages a provider serves on our own origin: only the fake's consent page, in the local bundle.
export function mountProviderPages(app: Hono<AppEnv>) {
  if (__ALLOW_FAKE_IDENTITY__) mountFakeConsentPage(app)
}
