import {
  type CompanyEntry,
  type CompanyViewer,
  useCompanyPages,
} from '../company-section/company-section'
import { Recent } from '../recent/recent'

// «Recientes» of a company: the pages of its menu this person can open.
export function CompanyRecent({
  slug,
  viewer,
  scope,
  entries,
  open,
  onOpenChange,
}: {
  slug: string
  viewer: CompanyViewer
  scope: string
  entries?: CompanyEntry[] | undefined
  /** What the person decided about the fold; `undefined` is open. */
  open?: boolean | undefined
  onOpenChange?: (open: boolean) => void
}) {
  const pages = useCompanyPages(viewer, entries)

  return (
    <Recent pages={pages} params={{ slug }} scope={scope} open={open} onOpenChange={onOpenChange} />
  )
}
