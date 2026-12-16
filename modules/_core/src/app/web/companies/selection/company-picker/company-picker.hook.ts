import { useMemo } from 'react'
import { useMyCompanies } from '#app/use-cases/companies/selection/list-my-companies/list-my-companies.hook'

// The API orders by the raw name; the picker orders the page as people of `language` read it.
export function useCompanyPicker(
  language: string,
  { enabled = true, retry }: { enabled?: boolean; retry?: false | undefined } = {},
) {
  const { data, isPending, isError, refetch } = useMyCompanies({ enabled, retry })
  const companies = useMemo(() => {
    const collator = new Intl.Collator(language)

    return data?.items.toSorted((a, b) => collator.compare(a.name, b.name))
  }, [data, language])

  return { companies, total: data?.total, isPending, isError, refetch }
}
