import type { ReactNode } from 'react'

// Who or what a record's line is about, over the rest of its text. A person wrote it, in any direction.
export function RecordName({ children }: { children: ReactNode }) {
  return <bdi className="min-w-0 font-medium wrap-anywhere text-text">{children}</bdi>
}
