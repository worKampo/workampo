import type { ReactNode } from 'react'

// Phrases one under another inside a text, such as the message of a field, where a block may not go.
export function Lines({ children }: { children: ReactNode }) {
  return <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">{children}</span>
}
