import { useLocation } from '@tanstack/react-router'
import { useCopy } from '../../../../_shared/copy/copy.hook'

// A company on its subdomain is reached at the origin itself; on the shared host, under /c/{slug}.
export function appAddress(slug: string, pathname: string) {
  const { host } = window.location
  return pathname.startsWith(`/c/${slug}`) ? `${host}/c/${slug}` : host
}

// Where the app of the company is opened, as it is shown, and its copy, which takes the whole of it.
export function useAppAddress(slug: string) {
  const { pathname } = useLocation()
  const { copyLink } = useCopy()
  const address = appAddress(slug, pathname)

  return { address, copy: () => void copyLink(`${window.location.protocol}//${address}`) }
}
