import { tenantUrl } from '../../../../_shared/tenancy/tenant-url/tenant-url'

type Environment = Parameters<typeof tenantUrl>[2]

// Not a valid slug or host, so it cannot appear in the address by chance.
const SLUG = '{slug}'

// What goes before and after the slug of a company address, as the person reads it: no scheme and
// no trailing slash. tenantUrl() stays the only place that knows how the environment builds it.
export function companyAddress(environment: Environment) {
  const [before = '', after = ''] = tenantUrl(SLUG, '/', environment).split(SLUG)

  return {
    before: before.replace(/^[a-z][a-z\d+.-]*:\/\//i, ''),
    after: after.replace(/\/+$/, ''),
  }
}
