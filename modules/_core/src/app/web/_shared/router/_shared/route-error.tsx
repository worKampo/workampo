import { type ErrorComponentProps, useMatches } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'

// Loaded only when a 403 comes: the signed-in shell's initial JS has a budget.
const GenericNoAccess = lazy(() =>
  import('../../no-access/no-access.generic-no-access').then(({ GenericNoAccess }) => ({
    default: GenericNoAccess,
  })),
)

const CompanyLostAccess = lazy(() =>
  import('../../no-access/no-access.company-lost-access').then(({ CompanyLostAccess }) => ({
    default: CompanyLostAccess,
  })),
)

// The error of a page inside a layout (the company's, the backoffice's). A 403 is the page's own state: it takes
// the content area and the layout stays. The place says its own texts and home in `staticData.forbidden`;
// without one the page offers the entry destination. Any other error is thrown again so that the root's
// 500 page shows it, as it did before this component existed.
export function RouteError({ error }: ErrorComponentProps) {
  const matches = useMatches()
  if (!(error instanceof ApiError)) throw error

  // A member whose every unit is off, or someone removed with the company open: its own pages cannot open, so the
  // page leaves it (ticket #73, E20; #414, E2). Only those two errors carry the company's name.
  if (error.company !== undefined) {
    return (
      <Suspense fallback={null}>
        <CompanyLostAccess
          company={error.company}
          reason={error.status === 404 ? 'removed' : 'lost'}
        />
      </Suspense>
    )
  }
  if (error.status !== 403) throw error

  const Place = matches.findLast((match) => match.staticData.forbidden)?.staticData.forbidden

  return <Suspense fallback={null}>{Place ? <Place /> : <GenericNoAccess />}</Suspense>
}
