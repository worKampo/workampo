import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { type Edited, saveOnVersion } from '../../../_shared/edit-version/edit-version'
import { type CompanyChange, type getCompanyContext, updateCompany } from '../../_api/companies.api'
import { historyQueryKeys, latestChangesQueryPrefix } from '../../_api/history-query-keys'
import {
  companyContextQueryKey,
  firstStepsQueryKey,
  myCompaniesQueryPrefix,
  openedLanguageQueryKey,
} from '../../_api/query-keys'
import { unitsQueryKey } from '../../_api/unit-query-keys'

type Context = Awaited<ReturnType<typeof getCompanyContext>>

type UpdateCompanyVariables = { change: CompanyChange; edited?: Edited<Context> }

// Changes one datum of the company. One at a time and in order, so of two quick choices the last one stays. The name
// goes with the version of the company and the rest with that of its settings, so neither meets the other's changes.
export function useUpdateCompany(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const queryKey = companyContextQueryKey(slug)

  return useMutation({
    scope: { id: `company-settings ${slug}` },
    mutationFn: ({ change, edited }: UpdateCompanyVariables) =>
      saveOnVersion({
        row: () => {
          const company = queryClient.getQueryData<Context>(queryKey)

          return (
            company && {
              ...company,
              version: 'name' in change ? company.version : company.configVersion,
            }
          )
        },
        refresh: () =>
          queryClient.refetchQueries({ queryKey, type: 'all' }, { throwOnError: true }),
        edited,
        send: (version) => updateCompany(client, { slug, input: { ...change, version } }),
      }),
    onSuccess: (saved) => keepInCompany(queryClient, { slug, saved }),
  })
}

// Whether someone else changed the settings since they were read: the answer brings one datum, so with its version the
// others held here would pass for the last ones. The version held stays instead, which the API refuses, and they are
// read again.
function missesAChange(held: Context, saved: Awaited<ReturnType<typeof updateCompany>>) {
  return 'configVersion' in saved && saved.configVersion > held.configVersion + 1
}

// The menu and the page say it at once; the lists that show it are asked for again when they are seen. An older answer
// of the context still on its way would bring the previous value back.
async function keepInCompany(
  queryClient: QueryClient,
  { slug, saved }: { slug: string; saved: Awaited<ReturnType<typeof updateCompany>> },
) {
  const context = companyContextQueryKey(slug)
  await queryClient.cancelQueries({ queryKey: context })
  const held = queryClient.getQueryData<Context>(context)
  if (held) {
    const isBehind = missesAChange(held, saved)
    queryClient.setQueryData<Context>(context, {
      ...held,
      ...saved,
      ...(isBehind && { configVersion: held.configVersion }),
    })
    if (isBehind) void queryClient.invalidateQueries({ queryKey: context })
  }
  // Whoever changes it does see it at once.
  if ('defaultLanguage' in saved) {
    queryClient.setQueryData(openedLanguageQueryKey(slug), saved.defaultLanguage)
  }
  for (const queryKey of [
    firstStepsQueryKey(slug),
    myCompaniesQueryPrefix,
    unitsQueryKey(slug),
    historyQueryKeys(slug),
    latestChangesQueryPrefix(slug),
  ]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}
