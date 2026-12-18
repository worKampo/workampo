import { createContext, type ReactNode, useContext, useMemo } from 'react'

export type EditSurfaceType = 'record' | 'form' | 'settings'

export type EditSurfaceState = { type: EditSurfaceType; readOnly: boolean }

const EditSurfaceContext = createContext<EditSurfaceState | null>(null)

// What a screen that edits is: a record, a form or settings (docs/design/components.md, "Edit surface").
// The pieces inside read it: a Form in a record takes no focus, the save bar hides when it is read-only.
export function EditSurface({
  type,
  readOnly = false,
  children,
}: {
  type: EditSurfaceType
  readOnly?: boolean
  children?: ReactNode
}) {
  const value = useMemo(() => ({ type, readOnly }), [type, readOnly])

  return <EditSurfaceContext.Provider value={value}>{children}</EditSurfaceContext.Provider>
}

// Null outside any surface.
export function useEditSurface(): EditSurfaceState | null {
  return useContext(EditSurfaceContext)
}

// Vite sets the environment: a test run throws, development logs, production does nothing.
export function reportMisuse(message: string) {
  if (import.meta.env?.MODE === 'test') throw new Error(message)
  if (import.meta.env?.DEV) console.error(message)
}
