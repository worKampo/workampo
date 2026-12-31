import type { QueryClient } from '@tanstack/react-query'
import type { RegisteredRouter } from '@tanstack/react-router'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import {
  companyContextQueryKey,
  companyLeavingQueryKey,
  companyLeftQueryKey,
  myCompaniesQueryPrefix,
} from '#app/use-cases/companies/_api/query-keys'

const isNotFound = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.code === 'companies.not_found'

// Something of the company on screen answered that it does not exist. It may be only that thing (a person out of the
// reader's branch), so the company itself is asked: when it no longer exists for them either, they were removed. Its
// name, which only the app still knows, is kept for the page that says so, and the company's loader runs again.
export async function leaveIfRemoved(queryClient: QueryClient, router: RegisteredRouter) {
  const params: { slug?: string } = router.state.matches.at(-1)?.params ?? {}
  if (params.slug === undefined) return
  const { slug } = params
  const queryKey = companyContextQueryKey(slug)
  const errorOf = () => queryClient.getQueryState(queryKey)?.error
  // Opened afresh, there is no name to say: the loader's own 404 is the page.
  const company = queryClient.getQueryData<{ name: string }>(queryKey)
  if (!company) return

  if (!isNotFound(errorOf()))
    await queryClient.refetchQueries({ queryKey }, { cancelRefetch: false })
  const error = errorOf()
  if (!isNotFound(error)) return
  // They are leaving it themselves: Mi cuenta ends it, with its answer or once the list no longer has the company.
  if (queryClient.getQueryData(companyLeavingQueryKey(slug)))
    return queryClient.invalidateQueries({ queryKey: myCompaniesQueryPrefix })

  queryClient.setQueryData(
    companyLeftQueryKey(slug),
    new ApiError({ code: error.code, status: error.status, company: company.name }),
  )
  queryClient.removeQueries({ queryKey })
  await router.invalidate()
}
