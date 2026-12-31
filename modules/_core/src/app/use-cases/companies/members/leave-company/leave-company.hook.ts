import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import type { listMyCompanies } from '../../_api/companies.api'
import { leaveCompany } from '../../_api/people.api'
import { companyLeavingQueryKey, myCompaniesQueryPrefix } from '../../_api/query-keys'
import { isForbidden } from '../../_shared/forbidden'

type Mine = Awaited<ReturnType<typeof listMyCompanies>>

// Leaves a company. A 404 says one is already out (an answer that was lost, asked again): it is done, and never reaches
// who watches for a company one was removed from. A 403 says that one owns it now: the list is read again before it ends.
export function useLeaveCompany() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (slug: string) => {
      try {
        await leaveCompany(client, slug)
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'companies.not_found') throw error
      }
    },
    onError: async (error) => {
      if (isForbidden(error))
        await queryClient.invalidateQueries({ queryKey: myCompaniesQueryPrefix })
    },
  })
}

// While `slug` is being left from its own pages, its 404 does not say that one was removed: the list of my companies is
// read again instead, and whoever is leaving goes on from it.
export function useLeavingOpenCompany(slug: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (slug === undefined) return
    const queryKey = companyLeavingQueryKey(slug)
    // Nobody watches it, so it would be dropped after a while.
    queryClient.setQueryDefaults(queryKey, { gcTime: Number.POSITIVE_INFINITY })
    queryClient.setQueryData(queryKey, true)

    return () => queryClient.removeQueries({ queryKey })
  }, [queryClient, slug])
}

// Drops all that is kept of a company one left, and takes it off my companies, which are read again. Apart from leaving:
// with that company on screen, its page goes first, or it would say that one is no longer there.
export function useForgetCompany() {
  const queryClient = useQueryClient()

  return useCallback(
    async (slug: string) => {
      // An older list still on its way would bring the company back.
      await queryClient.cancelQueries({ queryKey: myCompaniesQueryPrefix })
      queryClient.setQueriesData<Mine>({ queryKey: myCompaniesQueryPrefix }, (mine) => {
        if (!mine) return mine
        const items = mine.items.filter((company) => company.slug !== slug)

        return { ...mine, items, total: mine.total - (mine.items.length - items.length) }
      })
      void queryClient.invalidateQueries({ queryKey: myCompaniesQueryPrefix })
      // Every key of a company is ['companies', what, slug, …].
      queryClient.removeQueries({
        predicate: ({ queryKey: [domain, , of] }) => domain === 'companies' && of === slug,
      })
    },
    [queryClient],
  )
}
