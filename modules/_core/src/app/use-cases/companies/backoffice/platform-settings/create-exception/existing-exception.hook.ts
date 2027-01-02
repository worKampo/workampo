import { useQuery } from '@tanstack/react-query'
import { LIST_PAGE } from '@workampo/protocol/list-query'
import {
  audienceOf,
  type PlatformSettingKey,
  platformSettingsList,
} from '#domain/companies/platform-settings/platform-settings-list'
import { useApiClient } from '../../../../_shared/api-client-context'
import { settingsQueryOptions } from '../list-settings/list-settings.hook'

type Whom = {
  key: PlatformSettingKey
  companyId: string | null
  // By name, which is what the list searches by.
  person: { id: string; name: string } | null
}

// The exception somebody already has of a setting, if any: null while it is not known for whom.
export function useExistingException(whom: Whom | null) {
  const client = useApiClient()
  const { key, companyId, person } = whom ?? { key: '', companyId: null, person: null }
  const audience = audienceOf({ tenantId: companyId, userId: person?.id ?? null })
  const { data } = useQuery({
    ...settingsQueryOptions(client, {
      page: LIST_PAGE.page,
      pageSize: LIST_PAGE.maxPageSize,
      q: person?.name ?? '',
      sort: platformSettingsList.defaultSort,
      filters: { key: [key], for: [audience], ...(companyId && { company: [companyId] }) },
    }),
    enabled: whom !== null,
  })

  return whom === null
    ? undefined
    : data?.items.find(
        (row) =>
          (row.person?.id ?? null) === (person?.id ?? null) &&
          (row.company?.id ?? null) === companyId,
      )
}
