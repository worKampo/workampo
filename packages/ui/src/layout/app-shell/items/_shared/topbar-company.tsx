import type { ReactNode } from 'react'

// The company in the topbar: not a stop of its own, the side menu holds the link.
export function TopbarCompany({ avatar, name }: { avatar: ReactNode; name: string }) {
  return (
    <span className="flex min-w-0 grow items-center gap-2">
      {avatar}
      <span dir="auto" className="truncate text-sm font-semibold text-text">
        {name}
      </span>
    </span>
  )
}
