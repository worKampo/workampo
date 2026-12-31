import { Avatar, ListRowLink } from '@workampo/ui/content'
import { RouterListRowLink } from '../../_shared/router/_shared/router-list-row-link'
import { inAppPath } from '../../_shared/router/in-app-path/in-app-path'

// One of my companies in a list, which opens it. A company on another origin (its subdomain) is a full navigation; the
// router shows only ours, where the url is the workspace route of the slug.
export function CompanyRowLink({
  company,
  subtitle,
}: {
  company: { name: string; slug: string; url: string }
  subtitle: string
}) {
  // Names go through JSX only: React escapes them, so markup stays text.
  const row = {
    leading: <Avatar kind="company" name={company.name} />,
    title: company.name,
    subtitle,
  }

  return inAppPath(company.url) ? (
    <RouterListRowLink to="/c/$slug" params={{ slug: company.slug }} {...row} />
  ) : (
    <ListRowLink href={company.url} {...row} />
  )
}
